import { describe, expect, it } from "vitest";
import { bookById } from "../data/catalog";
import { dayKey, TIMEZONE } from "../domain/learning";
import { pickDailyWord, progressTotals, twelveWeekActivity, weekComparison } from "./learning-highlights";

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
