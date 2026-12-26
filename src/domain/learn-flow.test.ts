import { expect, it } from "vitest";
import { defaultBook } from "../data/catalog";
import { makeLearnFlow, typedQuestions } from "./learn-flow";
import { validateSnapshot } from "../data/validation";
import { createChange, INITIAL_GENERATION, importChange, materialize } from "../data/sync";
import {
  advanceLearnFlow,
  advanceSession,
  answerQuestion,
  beginGroupedLearn,
  beginSkillReview,
  emptySnapshot,
  introducedToday,
} from "./learning";
import { learningItems } from "./lexicon";
import { planReviews, replaySkills } from "./skills";

const words = defaultBook.catalog.words.slice(0, 10);

it("guesses every word before its card, checks earlier words in between and ends each group with flashcards", () => {
  const { steps } = makeLearnFlow(words, defaultBook.catalog.words, "grouped");
  expect(steps.filter(({ kind }) => kind === "card")).toHaveLength(10);
  for (const group of [0, 1]) {
    const own = steps.filter((step) => step.group === group);
    const batch = words.slice(group * 5, group * 5 + 5).map(({ id }) => id);
    for (const kind of ["guess", "card", "hear", "flash"]) expect(own.map((step) => step.kind)).toContain(kind);
    expect(own.at(-1)).toEqual({ kind: "flash", group, items: batch.map((wordId) => ({ wordId })) });
    for (const [index, step] of own.entries()) {
      if (step.kind === "guess") expect(own[index + 1]).toMatchObject({ kind: "card", wordId: step.wordId });
      if (step.kind !== "choose" && step.kind !== "hear") continue;
      expect(own[index - 1]).not.toMatchObject({ wordId: step.wordId });
      expect(own.slice(0, index)).toContainEqual({ kind: "card", group, wordId: step.wordId });
      expect(step.choices).toContain(step.answer);
    }
    const checked = own.flatMap((step) => (step.kind === "choose" || step.kind === "hear" ? [step.wordId] : []));
    expect(new Set(checked)).toEqual(new Set(batch));
  }
});

it("never shows the answer in a sentence to complete, for every word of the book", () => {
  const all = defaultBook.catalog.words;
  for (let start = 0; start < all.length; start += 5)
    for (const step of makeLearnFlow(all.slice(start, start + 5), all, "audit").steps)
      if (step.kind === "choose") {
        expect(step.prompt.split("___")).toHaveLength(2);
        expect(step.choices).toHaveLength(4);
        expect(new Set(step.choices).size).toBe(4);
      } else if (step.kind === "hear") expect(new Set(step.choices).size).toBe(step.choices.length);
});

it("does not ask for a word in the same sentence twice when the book has another", () => {
  const all = defaultBook.catalog.words;
  let repeated = 0;
  let guesses = 0;
  for (let start = 0; start < all.length; start += 5) {
    const batch = all.slice(start, start + 5);
    const { steps } = makeLearnFlow(batch, all, "audit");
    guesses += steps.filter(({ kind }) => kind === "guess").length;
    for (const question of typedQuestions(batch)) {
      const chosen = steps.find((step) => step.kind === "choose" && step.wordId === question.wordId);
      if (chosen?.kind === "choose" && chosen.prompt.replace("___", "________") === question.prompt) repeated++;
    }
  }
  expect(repeated).toBe(0);
  expect(guesses).toBeGreaterThan(560);
});

it("drops a known word from the rest of the flow but still asks it once at the end", () => {
  let snapshot = beginGroupedLearn(emptySnapshot(), defaultBook.catalog, words.slice(0, 5), "Bài 1", "round");
  const known = words[0].id;
  snapshot = validateSnapshot(advanceLearnFlow(snapshot, "round", 0, [], undefined, Date.now(), true));
  const { steps, index } = snapshot.session!.learnFlow!;
  expect(index).toBe(1);
  expect(
    steps.slice(1).some((step) => ("items" in step ? step.items : [step]).some(({ wordId }) => wordId === known)),
  ).toBe(false);
  expect(snapshot.progress[known]).toMatchObject({ tested: false });
  expect(snapshot.session!.questions[0]).toMatchObject({ kind: "cloze", wordId: known });
});

it("brings a mistyped word back once at the end of the round", () => {
  let snapshot = beginGroupedLearn(emptySnapshot(), defaultBook.catalog, words.slice(0, 5), "Bài 1", "round");
  while (snapshot.session!.phase === "learn")
    snapshot = advanceLearnFlow(snapshot, "round", snapshot.session!.learnFlow!.index);
  for (let index = 0; snapshot.session!.phase !== "complete"; index++) {
    const { answer, wordId } = snapshot.session!.questions[index];
    snapshot = answerQuestion(snapshot, "round", index, wordId === words[1].id ? "nope" : (answer as string), false);
    snapshot = validateSnapshot(advanceSession(snapshot, "round", index));
  }
  expect(snapshot.session!.questions.map(({ wordId }) => wordId)).toEqual([
    ...words.slice(0, 5).map(({ id }) => id),
    words[1].id,
  ]);
});

it("restores the guess and records only the final recall as evidence", () => {
  const catalog = defaultBook.catalog;
  let snapshot = beginGroupedLearn(emptySnapshot(), catalog, words.slice(0, 5), "Bài 1", "round");
  const step = snapshot.session!.learnFlow!.steps[0];
  expect(step.kind).toBe("guess");
  if (step.kind !== "guess") return;
  snapshot = advanceLearnFlow(snapshot, "round", 0, [], step.choices[0]);
  snapshot = validateSnapshot(JSON.parse(JSON.stringify(snapshot)));
  expect(snapshot.session!.learnFlow).toMatchObject({ index: 1, guess: step.choices[0] });
  expect(() => advanceLearnFlow(snapshot, "round", 0)).toThrow();
  while (snapshot.session!.phase === "learn") {
    const { index, steps } = snapshot.session!.learnFlow!;
    const activity = steps[index];
    snapshot = advanceLearnFlow(
      snapshot,
      "round",
      index,
      activity.kind === "choose" && activity.wordId === words[0].id ? [activity.wordId] : [],
    );
  }
  expect(snapshot.events).toEqual([]);
  expect(Object.values(snapshot.progress).every(({ tested }) => !tested)).toBe(true);
  const questions = snapshot.session!.questions;
  expect(questions.map(({ wordId }) => wordId)).toEqual(words.slice(0, 5).map(({ id }) => id));
  for (const [index, question] of questions.entries()) {
    snapshot = answerQuestion(snapshot, "round", index, question.answer, false);
    snapshot = advanceSession(snapshot, "round", index);
  }
  expect(snapshot.events.map(({ id }) => id)).toEqual(questions.map((_, index) => `round:${index}`));
  expect(replaySkills(snapshot.events)[words[0].id].recall?.box).toBe(1);
});

it("rotates required senses one at a time without advancing the first sense or counting another new word", () => {
  const catalog = defaultBook.catalog;
  const head = catalog.words.find(({ text }) => text === "establish")!;
  const items = learningItems(head);
  const at = Date.parse("2026-12-05T10:00:00+07:00");
  let state = beginGroupedLearn(emptySnapshot(), catalog, [head], "Học từ mới", "learn", at);
  while (state.session!.phase === "learn")
    state = advanceLearnFlow(state, "learn", state.session!.learnFlow!.index, [], undefined, at);
  expect(state.session!.questions).toHaveLength(1);
  const learned = state.session!.questions[0];
  expect(learned.senseCheck?.senseId).toBe("found");
  state = advanceSession(answerQuestion(state, "learn", 0, learned.answer, false, at), "learn", 0, at);
  expect(Object.keys(state.progress)).toEqual([learned.wordId]);
  expect(state.progress[learned.wordId].box).toBe(1);
  const learnedState = state;
  const seen = [learned.wordId];
  for (let day = 1; day < items.length; day++) {
    const time = at + 86_400_000 * day;
    const due = planReviews(
      state.progress,
      replaySkills(state.events),
      items.map(({ id }) => id),
      time,
    ).due[0];
    const review = [{ word: items.find(({ id }) => id === due.wordId)!, skill: due.skill }];
    state = beginSkillReview(state, catalog, review, "Ôn từ", `review-${day}`, time, true);
    expect(state.session!.questions).toHaveLength(1);
    const question = state.session!.questions[0];
    expect(seen).not.toContain(question.wordId);
    expect(question.senseCheck?.firstReview).toBe(true);
    seen.push(question.wordId);
    state = advanceSession(
      answerQuestion(state, `review-${day}`, 0, question.answer, false, time),
      `review-${day}`,
      0,
      time,
    );
    expect(validateSnapshot(state).progress[question.wordId]).toMatchObject({
      box: 1,
      tested: true,
      groupWordId: head.id,
    });
    expect(introducedToday(state, time)).toBe(0);
    expect(
      planReviews(
        state.progress,
        replaySkills(state.events),
        items.map(({ id }) => id),
        time,
      ).due,
    ).toEqual([]);
  }
  const seed = importChange(learnedState, "seed", "device", INITIAL_GENERATION);
  const change = createChange(learnedState, state, "review", "device", INITIAL_GENERATION)!;
  expect(materialize([], [seed, change]).progress).toEqual(state.progress);
  expect(state.progress[learned.wordId]).toEqual(learnedState.progress[learned.wordId]);
});
