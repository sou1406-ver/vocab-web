import { describe, expect, it } from "vitest";
import { bookById } from "../data/catalog";
import { dayKey, emptySnapshot, nextDue, TIMEZONE } from "../domain/learning";
import {
  pickDailyWord,
  progressTotals,
  recentSkillBreakdown,
  sevenDayForecast,
  twelveWeekActivity,
  weekComparison,
} from "./learning-highlights";
import { wordOverview } from "./word-overview";

describe("daily word", () => {
  const words = bookById("toeic-600")!.catalog.words.slice(0, 3);

  it("chooses a due word, then keeps the saved word when the due list changes", () => {
    const day = "2026-12-03";
    expect(pickDailyWord(words, ["removed", words[2].id], day)).toBe(words[2]);
    expect(pickDailyWord(words, [words[1].id], day, words[2].id)).toBe(words[2]);
    expect(pickDailyWord(words, [words[1].id], day, "removed")).toBe(words[1]);
    expect(pickDailyWord(words, [], day)).toBe(pickDailyWord(words, [], day));
  });

  it("starts a new day at midnight in Vietnam", () => {
    expect(dayKey(Date.parse("2026-12-02T16:59:59Z"), TIMEZONE)).toBe("2026-12-02");
    expect(dayKey(Date.parse("2026-12-02T17:00:00Z"), TIMEZONE)).toBe("2026-12-03");
  });
});

it("groups 12 Monday-based weeks and counts correct scored answers in four levels", () => {
  const countByDay = [1, 3, 6, 10];
  const events = countByDay.flatMap((count, index) =>
    Array.from({ length: count }, () => ({ day: `2026-11-${27 + index}`, correct: true })),
  );
  const days = twelveWeekActivity(
    [
      ...events,
      { day: "2026-11-30", correct: false },
      { day: "2026-11-30", correct: true, questionKind: "write-sentence" },
    ],
    "2026-12-03",
  );
  expect(days).toHaveLength(84);
  expect(days[0]).toEqual({ day: "2026-09-14", count: 0, level: 0, future: false });
  expect(days.at(-1)).toEqual({ day: "2026-12-06", count: 0, level: 0, future: true });
  expect(days.filter(({ level }) => level).map(({ count, level }) => [count, level])).toEqual([
    [1, 1],
    [3, 2],
    [6, 3],
    [10, 4],
  ]);
});

it("compares the same elapsed weekdays in the current and previous week", () => {
  const days = twelveWeekActivity(
    ["2026-11-23", "2026-11-27", "2026-11-30", "2026-12-02", "2026-12-04"].map((day) => ({
      day,
      correct: true,
    })),
    "2026-12-03",
  );
  expect(weekComparison(days)).toMatchObject({ count: 2, previous: 1 });
});

it("counts seen words once and shows stable only with both skills at box five", () => {
  const [first, second, third] = bookById("toeic-600")!.catalog.words;
  const sample = {
    startedAt: 1,
    startedDay: "2026-12-04",
    tested: true,
    box: 5,
    dueAt: 2,
    correct: 1,
    incorrect: 0,
    policyVersion: 1 as const,
  };
  const skill = { box: 5, dueAt: 2, correct: 1, incorrect: 0 };
  const seen = { ...first, learningItems: [{ id: "other-sense", senseId: "other" }] };
  const progress = { "other-sense": { ...sample, tested: false }, [second.id]: sample, [third.id]: sample };
  expect(
    progressTotals([seen, second, third], progress, {
      [third.id]: { recognition: skill, recall: skill },
      [second.id]: { recognition: skill },
    }),
  ).toEqual({ learned: 3, stable: 1 });
});

it("previews the next seven local days without counting a word twice or reviewing it again today", () => {
  const words = bookById("toeic-600")!
    .catalog.words.slice(0, 5)
    .map((word) => ({
      ...word,
      learningItems: undefined,
    }));
  const at = Date.parse("2026-12-03T18:00:00Z");
  const baseline = {
    startedAt: at - 86400000,
    startedDay: "2026-12-03",
    tested: true,
    box: 1,
    dueAt: at - 1000,
    correct: 1,
    incorrect: 0,
    policyVersion: 1 as const,
  };
  const data = emptySnapshot();
  data.progress = {
    [words[0].id]: { ...baseline, dueAt: nextDue(at, -1) },
    [words[1].id]: { ...baseline, reviewedDay: "2026-12-04" },
    [words[2].id]: { ...baseline, dueAt: nextDue(at, 6) },
    [words[3].id]: { ...baseline, dueAt: nextDue(at, 7) },
    [words[4].id]: { ...baseline, tested: false },
  };
  const { nextReview } = wordOverview(words, data, at);
  const forecast = sevenDayForecast([...words, words[0]], nextReview, at, TIMEZONE);
  expect(forecast.days.map(({ count }) => count)).toEqual([1, 1, 0, 0, 0, 0, 1]);
  expect(forecast.days[0].day).toBe("2026-12-04");
  expect(forecast).toMatchObject({ total: 3, minutesPerDay: 1 });
  expect(sevenDayForecast([], nextReview, at, TIMEZONE)).toMatchObject({ total: 0, minutesPerDay: 0 });
});

it("separates box counts and scored answers from the last 30 calendar days by skill", () => {
  const at = Date.parse("2026-12-04T03:00:00Z");
  const id = "word";
  const box = { box: 3, dueAt: at, correct: 1, incorrect: 0 };
  const result = recentSkillBreakdown(
    { [id]: { recognition: box, recall: { ...box, box: 6 } } },
    new Set([id]),
    [
      { at: nextDue(at, -30), wordId: id, questionKind: "recall", correct: false },
      { at: nextDue(at, -29), wordId: id, questionKind: "recall", correct: true },
      { at, wordId: id, questionKind: "meaning", correct: false },
      { at, wordId: id, questionKind: "write-sentence", correct: true },
      { at, wordId: "other-book", questionKind: "recall", correct: false },
      { at: at + 1, wordId: id, questionKind: "meaning", correct: true },
    ],
    at,
    TIMEZONE,
  );
  expect(result).toEqual({
    recognition: { boxes: [0, 0, 1, 0, 0, 0], correct: 0, total: 1 },
    recall: { boxes: [0, 0, 0, 0, 0, 1], correct: 1, total: 1 },
  });
});
