import { describe, expect, it } from "vitest";
import { bookById } from "../data/catalog";
import { dayKey, emptySnapshot } from "../domain/learning";
import { learningItems } from "../domain/lexicon";
import type { WordProgress } from "../domain/types";
import { getLessonOverview } from "./lessons-overview";

const catalog = bookById("toeic-600")!.catalog;
const at = Date.parse("2026-12-03T04:00:00Z");
const entry = (overrides: Partial<WordProgress> = {}): WordProgress => ({
  startedAt: at - 86400000,
  startedDay: dayKey(at - 86400000),
  tested: true,
  box: 2,
  dueAt: at + 86400000,
  correct: 1,
  incorrect: 0,
  policyVersion: 1,
  ...overrides,
});
const overview = (snapshot = emptySnapshot()) =>
  getLessonOverview(catalog, snapshot.progress, snapshot.events, snapshot.settings.timezone, at);

describe("lesson overview", () => {
  it("counts catalog words once and keeps dots in book order", () => {
    const lessons = overview();
    expect(lessons).toHaveLength(50);
    expect(lessons.flatMap((item) => item.dots)).toHaveLength(600);
    for (const item of lessons) {
      expect(item.status).toBe("new");
      expect(item.dots.map((dot) => dot.wordId)).toEqual(
        catalog.words.filter((word) => word.lesson === item.lesson.id).map((word) => word.id),
      );
    }
  });

  it("distinguishes started lessons, learned words and overdue words without writing progress", () => {
    const snapshot = emptySnapshot();
    const [learned, due, untested] = catalog.words;
    snapshot.progress[learned.id] = entry();
    snapshot.progress[due.id] = entry({ dueAt: at - 1 });
    snapshot.progress[untested.id] = entry({ tested: false, dueAt: at - 1 });
    const before = structuredClone(snapshot);
    const [item] = overview(snapshot);
    expect(item).toMatchObject({ learned: 2, due: 1, status: "started" });
    expect(item.dots.slice(0, 3).map((dot) => dot.state)).toEqual(["learned", "due", "new"]);
    expect(snapshot).toEqual(before);
  });

  it("counts a due secondary sense once and honors the current reviewed-day rule", () => {
    const snapshot = emptySnapshot();
    const word = catalog.words.find((item) => item.id === "establish-1")!;
    const [primary, secondary] = learningItems(word);
    snapshot.progress[primary.id] = entry();
    snapshot.progress[secondary.id] = entry({ groupWordId: word.id, dueAt: at - 1 });
    expect(overview(snapshot)[0]).toMatchObject({ learned: 1, due: 1 });
    snapshot.progress[primary.id].reviewedDay = dayKey(at, snapshot.settings.timezone);
    expect(overview(snapshot)[0]).toMatchObject({ learned: 1, due: 0 });
  });
});
