import { expect, it } from "vitest";
import { defaultBook } from "../data/catalog";
import { makeLearnFlow } from "./learn-flow";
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

it("plans alternating five-word activities with a shorter option", () => {
  const full = makeLearnFlow(words, defaultBook.catalog.words, "grouped");
  expect(full.steps.filter(({ kind }) => kind === "card")).toHaveLength(10);
  expect(full.steps.flatMap((step) => (step.kind === "match" ? [step.items.length] : []))).toEqual([5, 5]);
  for (const group of [0, 1]) {
    const steps = full.steps.filter((step) => step.group === group);
    expect(new Set(steps.map(({ kind }) => kind))).toEqual(
      new Set(["guess", "card", "listen", "match", "tiles", "drag", "arrange", "speak"]),
    );
    for (const [index, step] of steps.entries()) {
      if (step.kind === "guess") expect(steps[index + 1]).toMatchObject({ kind: "card", wordId: step.wordId });
    }
  }
  const short = makeLearnFlow(words, defaultBook.catalog.words, "grouped", true);
  expect(short.steps.some(({ kind }) => kind === "drag" || kind === "speak")).toBe(false);
  expect(short.steps.filter(({ kind }) => kind === "card")).toHaveLength(10);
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
      activity.kind === "listen" && activity.wordId === words[0].id ? [activity.wordId] : [],
    );
  }
  expect(snapshot.events).toEqual([]);
  expect(Object.values(snapshot.progress).every(({ tested }) => !tested)).toBe(true);
  const questions = snapshot.session!.questions;
  expect(questions.map(({ wordId }) => wordId)).toEqual([...words.slice(0, 5).map(({ id }) => id), words[0].id]);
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
