import { expect, it } from "vitest";
import { beginGroupedLearn, dayKey, emptySnapshot, introducedToday } from "../domain/learning";
import { learningStreak } from "../domain/streak";
import { answerStory, isStoryDay, storyDays, storyIndex } from "../domain/story";
import type { Snapshot } from "../domain/types";
import { defaultBook as book } from "./catalog";
import { STORY_REVIEW, stories, storyChoices, storyFor, storyQuestion, storyReview } from "./stories";
import { validateSnapshot } from "./validation";

const at = Date.parse("2026-12-27T10:00:00+07:00");
const today = "2026-12-27";
const fill = (snapshot: Snapshot, day: string, inputs?: string[], time = at) => {
  const story = storyFor(day);
  return answerStory(
    snapshot,
    book.catalog,
    day,
    story.words.map((word, index) => ({ question: storyQuestion(story, word), input: inputs?.[index] ?? word.form })),
    time,
  );
};

it("has a passage for every day, with real choices and one blank per word", () => {
  expect(stories.length).toBeGreaterThanOrEqual(30);
  expect(storyIndex("2026-12-01", stories.length)).toBe(0);
  expect(storyIndex("2027-01-01", 30)).toBe(1);
  expect(storyFor(today).title).toBe("Quán cà phê mới");
  for (const story of stories) {
    expect(story.words).toHaveLength(3);
    for (const target of story.words) {
      const choices = storyChoices(target.word, book, story.title);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain(target.word.meaning);
      expect(storyQuestion(story, target).prompt.match(/_{3,}/g)).toHaveLength(1);
    }
  }
});

it("teaches the words of the day and leaves an open lesson alone", () => {
  const open = beginGroupedLearn(emptySnapshot(), book.catalog, book.catalog.words.slice(0, 5), "Bài 1", "round", at);
  const next = validateSnapshot(fill(open, today, ["predicted", "wrong", "mix-up"]));
  expect(next.session).toEqual(open.session);
  expect(next.events.map(({ correct, mode }) => [mode, correct])).toEqual([
    ["learn", true],
    ["learn", false],
    ["learn", true],
  ]);
  expect(next.progress["predict-32"]).toMatchObject({ tested: true, box: 1 });
  expect(dayKey(next.progress["predict-32"].dueAt)).toBe("2026-12-28");
  expect(introducedToday(next, at)).toBe(3);
  expect(storyDays(next.events)).toEqual(new Map([[today, "done"]]));
});

it("marks a day made up later as late, without joining the streak again", () => {
  const next = validateSnapshot(fill(emptySnapshot(), "2026-12-25"));
  expect(storyDays(next.events)).toEqual(new Map([["2026-12-25", "late"]]));
  expect(learningStreak(next.events, at)).toBe(1);
  // Doing an on-time day again another day keeps its colour.
  const again = fill(fill(emptySnapshot(), today), today, undefined, at + 86_400_000);
  expect(storyDays(again.events).get(today)).toBe("done");
});

it("counts doing a passage again as a review", () => {
  const first = fill(emptySnapshot(), today);
  const second = validateSnapshot(fill(first, today, undefined, first.progress["predict-32"].dueAt + 3_600_000));
  expect(second.events.slice(3).every(({ mode }) => mode === "practice")).toBe(true);
  expect(second.progress["predict-32"].box).toBe(2);
});

it("reviews old words, the due ones first, and never the words of the passage", () => {
  let snapshot = emptySnapshot();
  for (const day of ["2026-12-26", "2026-12-25", today]) snapshot = fill(snapshot, day);
  snapshot.progress["fare-38"].dueAt = 1;
  const review = storyReview(storyFor(today), book, snapshot);
  expect(review).toHaveLength(STORY_REVIEW);
  expect(review[0].wordId).toBe("fare-38");
  const own = new Set(storyFor(today).words.map(({ word }) => word.id));
  expect(review.some(({ wordId }) => own.has(wordId))).toBe(false);
  expect(storyReview(storyFor(today), book, emptySnapshot())).toEqual([]);
});

it("opens only days from the first passage to today", () => {
  expect(isStoryDay(today, today)).toBe(true);
  for (const day of ["2026-12-28", "2026-11-30", "2026-12-32", "hello"]) expect(isStoryDay(day, today)).toBe(false);
  expect(() => fill(emptySnapshot(), "2026-12-28")).toThrow();
});
