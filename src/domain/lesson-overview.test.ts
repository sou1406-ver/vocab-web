import { describe, expect, it } from "vitest";
import { bookById } from "../data/catalog";
import { emptySnapshot } from "./learning";
import { lessonOverview } from "./lesson-overview";
import { learningItems } from "./lexicon";
import type { WordProgress } from "./types";

const catalog = bookById("toeic-600")!.catalog;
const at = Date.parse("2026-12-03T04:00:00Z");
const progress = (dueAt = at + 86400000): WordProgress => ({
  startedAt: at - 864000000,
  startedDay: "2026-11-23",
  tested: true,
  box: 2,
  dueAt,
  correct: 1,
  incorrect: 0,
  policyVersion: 1,
});
describe("lesson word overview", () => {
  it("builds one ordered dot per catalog word, grouped into the real lessons", () => {
    const overview = lessonOverview(catalog, emptySnapshot(), at);
    expect(overview).toHaveLength(50);
    expect(overview.flatMap((lesson) => lesson.dots)).toHaveLength(600);
    for (const lesson of overview) {
      expect(lesson.dots.map((dot) => dot.wordId)).toEqual(
        catalog.words.filter((word) => word.lesson === lesson.lesson.id).map((word) => word.id),
      );
      expect(lesson.dots.every((dot) => dot.state === "new")).toBe(true);
      expect(lesson.words.slice(0, 4).map((word) => word.text)).toHaveLength(4);
    }
  });
  it("gives due rings priority over tested fill and ignores untested overdue seeds", () => {
    const state = emptySnapshot(),
      [learned, due, newWord] = catalog.words;
    state.progress[learned.id] = progress();
    state.progress[due.id] = progress(at - 1);
    state.progress[newWord.id] = { ...progress(at - 1), tested: false };
    const before = structuredClone(state);
    expect(lessonOverview(catalog, state, at)[0]).toMatchObject({
      learned: 2,
      due: 1,
      dots: [
        { wordId: learned.id, state: "learned" },
        { wordId: due.id, state: "due" },
        { wordId: newWord.id, state: "new" },
        ...catalog.words
          .filter((word) => word.lesson === 1)
          .slice(3)
          .map((word) => ({ wordId: word.id, state: "new" })),
      ],
    });
    expect(state).toEqual(before);
  });
  it("uses the existing reviewed-day rule and folds additional due senses into one word dot", () => {
    const state = emptySnapshot(),
      word = catalog.words.find((word) => word.id === "establish-1")!;
    const items = learningItems(word);
    for (const item of items) state.progress[item.id] = progress();
    state.progress[items[1].id] = progress(at - 1);
    let lesson = lessonOverview(catalog, state, at)[0];
    expect(lesson.dots.find((dot) => dot.wordId === word.id)?.state).toBe("due");
    expect(lesson.due).toBe(1);
    state.progress[word.id].reviewedDay = "2026-12-03";
    // The first item may not carry groupWordId in a legacy seed; preserve real sense grouping.
    for (const item of items) if (item.id !== word.id) state.progress[item.id].groupWordId = word.id;
    lesson = lessonOverview(catalog, state, at)[0];
    expect(lesson.dots.find((dot) => dot.wordId === word.id)?.state).toBe("learned");
    expect(lesson.due).toBe(0);
  });
});
