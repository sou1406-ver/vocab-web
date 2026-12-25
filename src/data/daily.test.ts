import { expect, it } from "vitest";
import clips from "../../content/books/toeic-600/clips.json";
import films from "../../content/books/toeic-600/dictation-films.json";
import part5 from "../../content/books/toeic-600/part5.json";
import { validateDictationFilms, validatePart5 } from "../../scripts/lib/daily-content.mjs";
import { answerDaily, DAILY_SIZE, dailyAnswers, dailyCount } from "../domain/daily";
import { beginSession, dayKey, emptySnapshot } from "../domain/learning";
import type { Snapshot } from "../domain/types";
import { bookById } from "./catalog";
import {
  blanksFor,
  blankText,
  checkBlanks,
  dailyLessons,
  dictationPool,
  dictationQuestion,
  loadPart5Pool,
  pickDictation,
  pickPart5,
} from "./daily";
import { validateSnapshot } from "./validation";

const book = bookById("toeic-600")!;
const at = Date.parse("2026-12-26T05:00:00Z");
const day = dayKey(at);
const studiedLesson = (lesson: number): Snapshot => ({
  ...emptySnapshot(),
  progress: Object.fromEntries(
    book.catalog.words
      .filter((word) => word.lesson === lesson)
      .flatMap((word) => [word.id, ...(word.learningItems ?? []).map(({ id }) => id)])
      .map((id) => [
        id,
        {
          startedAt: 1,
          startedDay: "2026-12-01",
          box: 2,
          dueAt: at,
          correct: 1,
          incorrect: 0,
          tested: true,
          policyVersion: 1,
        },
      ]),
  ),
});
const lessonOf = new Map(book.catalog.words.map((word) => [word.id, word.lesson]));

it("accepts the bundled daily content and rejects broken questions", () => {
  validatePart5(part5, book.catalog.words);
  validateDictationFilms(films, clips);
  const broken = (change: object) => () => validatePart5([{ ...part5[0], ...change }], book.catalog.words);
  expect(broken({ wordId: "missing" })).toThrow("unknown word");
  expect(broken({ prompt: "No blank." })).toThrow("one blank");
  expect(broken({ answer: "other" })).toThrow("four different options");
  expect(broken({ why: "" })).toThrow("explanation");
  expect(() => validateDictationFilms([{ ...films[0], file: "https://example.com/a.mp4" }], clips)).toThrow("file");
});

it("picks five words the learner has studied and moves on to new questions the next day", async () => {
  let snapshot = studiedLesson(2);
  const lessons = dailyLessons(book, snapshot, "a");
  expect(lessons).toEqual([2, 1]);
  // No pack can be fetched here, so this is also the offline case.
  const pool = await loadPart5Pool(book, lessons);
  const first = pickPart5(pool, book, snapshot, lessons, "a");
  expect(pickPart5(pool, book, snapshot, lessons, "a")).toEqual(first);
  expect(first).toHaveLength(DAILY_SIZE);
  expect(new Set(first.map(({ question }) => question.wordId)).size).toBe(DAILY_SIZE);
  expect(first.every(({ question }) => lessonOf.get(question.wordId) === 2)).toBe(true);
  first.forEach(({ question }, index) => {
    snapshot = answerDaily(snapshot, book.catalog, "part-5", day, index, question, question.answer, at);
  });
  const second = pickPart5(pool, book, snapshot, lessons, "b").map(({ question }) => question.sourceId);
  expect(second).toHaveLength(DAILY_SIZE);
  expect(first.some(({ question }) => second.includes(question.sourceId))).toBe(false);
});

it("gives a new learner a full set", async () => {
  const snapshot = emptySnapshot();
  const lessons = dailyLessons(book, snapshot, "a");
  expect(lessons).toEqual([1]);
  expect(pickPart5(await loadPart5Pool(book, lessons), book, snapshot, lessons, "a")).toHaveLength(DAILY_SIZE);
  expect(pickDictation(book, snapshot, lessons, "a")).toHaveLength(DAILY_SIZE);
});

it("mixes two film lines with three spoken sentences of studied words", () => {
  const snapshot = studiedLesson(32);
  const items = pickDictation(book, snapshot, dailyLessons(book, snapshot, "a"), "a");
  expect(items.map(({ film }) => Boolean(film))).toEqual([true, false, false, true, false]);
  expect(items.every(({ wordId }) => lessonOf.get(wordId) === 32)).toBe(true);
  expect(new Set(items.map(({ wordId }) => wordId)).size).toBe(DAILY_SIZE);
});

it("blanks the lesson word and never two words in a row", () => {
  const { film, spoken } = dictationPool(book, "a");
  expect(film).toHaveLength(films.length);
  expect(new Set(spoken.map(({ wordId }) => wordId)).size).toBeGreaterThan(400);
  for (const item of [...film, ...spoken]) {
    expect(item.blanks.length).toBeLessThanOrEqual(3);
    item.blanks.slice(1).forEach(({ start }, index) => {
      expect(item.en.slice(item.blanks[index].end, start)).toMatch(/[\p{L}\p{N}]/u);
    });
    expect(checkBlanks(item, blankText(item)).every(Boolean)).toBe(true);
  }
  expect(blanksFor("Nothing here.", "goal", "a")).toBeNull();
  const item = film[0];
  expect(
    checkBlanks(
      item,
      blankText(item).map((text) => ` ${text.toUpperCase()} `),
    ).every(Boolean),
  ).toBe(true);
  expect(checkBlanks(item, []).some(Boolean)).toBe(false);
});

it("saves answers as practice beside an open session, without moving the schedule", () => {
  const words = book.catalog.words.filter((word) => word.lesson === 1).slice(0, 2);
  const before = beginSession(studiedLesson(32), book.catalog, words, "learn", "Bài 1", "open", at);
  const item = pickDictation(book, before, [32], "a")[0];
  const question = dictationQuestion(item);
  let after = answerDaily(before, book.catalog, "dictation", day, 0, question, question.answer, at);
  after = answerDaily(after, book.catalog, "dictation", day, 0, question, "wrong", at);
  validateSnapshot(JSON.parse(JSON.stringify(after)));
  expect(after.session).toEqual(before.session);
  expect(after.history).toEqual(before.history);
  expect(dailyCount(after.events, day, "dictation")).toBe(1);
  expect(dailyCount(after.events, day, "part-5")).toBe(0);
  expect(dailyAnswers(after.events, day, "dictation")[0]).toMatchObject({ correct: true, mode: "practice", day });
  for (const [id, { box, dueAt, reviewedDay }] of Object.entries(before.progress))
    expect(after.progress[id]).toMatchObject({ box, dueAt, ...(reviewedDay ? { reviewedDay } : {}) });
  expect(Object.keys(after.progress)).toEqual(Object.keys(before.progress));
  expect(() => answerDaily(before, book.catalog, "dictation", "2026-12-25", 0, question, "", at)).toThrow("ngày mới");
});
