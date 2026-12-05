import { expect, it } from "vitest";
import { defaultBook } from "../data/catalog";
import { addSessionContext } from "../data/passages";
import { validateSnapshot } from "../data/validation";
import { wordOverview } from "../features/word-overview";
import { advanceSession, answerQuestion, beginSession, beginSkillReview, emptySnapshot } from "./learning";
import { limitTodayReview, todayAction, todayLearnPlan, withTodayRecap } from "./today-session";
import type { Snapshot } from "./types";
import { needsLearning } from "./lexicon";

const catalog = defaultBook.catalog;
const morning = Date.parse("2026-12-05T03:00:00Z");
const tomorrow = morning + 86_400_000;

function complete(snapshot: Snapshot, at: number, missFirst = false) {
  while (snapshot.session && snapshot.session.phase !== "complete") {
    const { id, index, phase, questions } = snapshot.session;
    snapshot =
      phase === "question"
        ? answerQuestion(snapshot, id, index, missFirst && index === 0 ? "" : questions[index].answer, false, at)
        : advanceSession(snapshot, id, index, at);
  }
  return snapshot;
}

function open(before: Snapshot, at: number, id: string) {
  const overview = wordOverview(catalog.words, before, at);
  const { newWords, recap } = todayLearnPlan(catalog.words, overview.reviews.due, before, at);
  const next = beginSession(before, catalog, newWords, "learn", id, id, at);
  return {
    overview,
    newWords,
    recap,
    snapshot: withTodayRecap(addSessionContext(next, before, newWords), newWords, recap),
  };
}

it("keeps two same-day batches fresh and caps the next-day recap even if review is the default", () => {
  const first = open(emptySnapshot(), morning, "first");
  expect(first.newWords).toHaveLength(10);
  expect(first.recap).toHaveLength(0);
  const second = open(complete(first.snapshot, morning), morning, "second");
  expect(second.newWords).toHaveLength(10);
  expect(second.recap).toHaveLength(0);
  expect(second.newWords.every((word) => !first.newWords.includes(word))).toBe(true);
  const dayTwo = complete(second.snapshot, morning);
  const third = open(dayTwo, tomorrow, "third");
  console.info(
    "Today rounds after policy",
    [first, second, third].map((round) => ({
      fresh: round.snapshot.session!.questions.length - round.recap.length,
      old: round.recap.map(({ id }) => id),
    })),
  );
  expect(third.newWords).toHaveLength(10);
  expect(third.recap.map(({ id }) => id)).toEqual(third.overview.reviews.due.slice(0, 2).map(({ wordId }) => wordId));
  expect(third.recap).toHaveLength(2);
  expect(todayAction(10, third.overview.reviews.due.length)).toBe("review");
  expect(third.snapshot.session?.mode).toBe("learn");
  const positions = third.snapshot.session!.questions.flatMap((question, index) =>
    "todayRecap" in question && question.todayRecap ? [index] : [],
  );
  expect(positions[0]).toBeGreaterThanOrEqual(2);
  expect(positions[1] - positions[0]).toBeGreaterThan(1);
  const reloaded = validateSnapshot(JSON.parse(JSON.stringify(third.snapshot)));
  const completed = complete(reloaded, tomorrow);
  for (const word of third.recap) {
    const { box, dueAt, reviewedDay, correct } = dayTwo.progress[word.id];
    expect(completed.progress[word.id]).toMatchObject({ box, dueAt, correct: correct + 1 });
    expect(completed.progress[word.id].reviewedDay).toBe(reviewedDay);
  }
  expect(completed.events.filter((event) => event.sessionId === "third" && event.mode === "practice")).toHaveLength(2);
  const items = third.overview.reviews.due.map(({ wordId, skill }) => ({
    word: third.overview.byItemId.get(wordId)!,
    skill,
  }));
  const review = limitTodayReview(beginSkillReview(dayTwo, catalog, items, "review", "review", tomorrow));
  expect(review.session?.questions).toHaveLength(15);
});

it("only allows same-day words back as recaps if they were missed", () => {
  const first = open(emptySnapshot(), morning, "first");
  const second = open(complete(first.snapshot, morning, true), morning, "second");
  expect(second.recap.map(({ id }) => id)).toEqual([first.newWords[0].id]);
  expect(second.newWords.every((word) => !first.newWords.includes(word))).toBe(true);
});

it("defaults to learning at 10 overdue and to review at 11, with a fallback for only one action", () => {
  expect(todayAction(10, 0)).toBe("learn");
  expect(todayAction(10, 10)).toBe("learn");
  expect(todayAction(10, 11)).toBe("review");
  expect(todayAction(0, 1)).toBe("review");
  expect(todayAction(0, 0)).toBeNull();
});

it("reproduces the previous Today policy for the before/after report", () => {
  const legacyOpen = (snapshot: Snapshot, at: number, id: string) => {
    const { reviews, byItemId } = wordOverview(catalog.words, snapshot, at);
    if (reviews.due.length) {
      const items = [...reviews.due.slice(0, 20), ...reviews.extra.slice(0, 3)].map(({ wordId, skill }) => ({
        word: byItemId.get(wordId)!,
        skill,
      }));
      return addSessionContext(
        beginSkillReview(snapshot, catalog, items, id, id, at),
        snapshot,
        items.map(({ word }) => word),
      );
    }
    const lesson = catalog.words.find((word) => needsLearning(word, snapshot))!.lesson;
    const words = catalog.words.filter((word) => word.lesson === lesson && needsLearning(word, snapshot)).slice(0, 5);
    return addSessionContext(beginSession(snapshot, catalog, words, "learn", id, id, at), snapshot, words);
  };
  let snapshot = emptySnapshot();
  const counts = [morning, morning, tomorrow].map((at, index) => {
    const old = new Set(
      Object.entries(snapshot.progress)
        .filter(([, value]) => value.tested)
        .map(([id]) => id),
    );
    const next = legacyOpen(snapshot, at, `before-${index}`);
    const oldQuestions = next.session!.questions.filter((question) => old.has(question.wordId));
    snapshot = complete(next, at);
    return {
      mode: next.session!.mode,
      fresh: next.session!.questions.length - oldQuestions.length,
      old: oldQuestions.length,
      oldIds: oldQuestions.map(({ wordId }) => wordId),
    };
  });
  console.info("legacy Today rounds", counts);
  expect(counts.map(({ mode, fresh, old }) => [mode, fresh, old])).toEqual([
    ["learn", 5, 0],
    ["learn", 7, 0],
    ["review", 0, 12],
  ]);
});
