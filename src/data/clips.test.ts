import { expect, it } from "vitest";
import clips from "../../content/books/toeic-600/clips.json";
import writing from "../../content/books/toeic-600/writing.json";
import { validateClips, validateWriting } from "../../scripts/lib/clip-content.mjs";
import { familyForms } from "../../scripts/lib/word-forms.mjs";
import { containsForm, validContextQuestion } from "../domain/context";
import { beginExerciseSession, beginGroupedLearn, emptySnapshot } from "../domain/learning";
import { bookById } from "./catalog";
import { clipFor, clipLines } from "./clips";
import { writingQuestions } from "./passages";
import { validateSnapshot } from "./validation";

const book = bookById("toeic-600")!;
const lesson = book.catalog.words.filter((word) => word.lesson === 32);

it("accepts the bundled clips and writing prompts and rejects broken ones", () => {
  validateClips(clips, book.catalog.words);
  validateWriting(writing, book.catalog.words, familyForms);
  const broken = (change: object) => () => validateClips([{ ...clips[0], ...change }], book.catalog.words);
  expect(broken({ wordId: "missing" })).toThrow("unknown word");
  expect(broken({ video: "https://youtu.be/x" })).toThrow("invalid YouTube ID");
  expect(broken({ end: clips[0].start + 60 })).toThrow("second cut");
  expect(broken({ form: "finished" })).toThrow("exactly once");
  expect(() => validateClips([clips[0], clips[0]], book.catalog.words)).toThrow("duplicate");
  expect(() =>
    validateWriting([{ ...writing[0], models: ["No word here."] }], book.catalog.words, familyForms),
  ).toThrow("two samples");
});

it("starts every lesson that has film moments with their lines", () => {
  const lessons = new Map(book.catalog.words.map((word) => [word.id, word.lesson]));
  expect([...new Set(clips.map(({ wordId }) => lessons.get(wordId)))].sort()).toEqual([24, 27, 29, 31, 32, 40, 42, 49]);
  for (const id of [24, 27, 29, 31, 40, 42, 49]) {
    const words = book.catalog.words.filter((word) => word.lesson === id);
    const snapshot = beginGroupedLearn(
      emptySnapshot(),
      book.catalog,
      words,
      `Bài ${id}`,
      "clips",
      1,
      true,
      clipLines(words),
    );
    validateSnapshot(JSON.parse(JSON.stringify(snapshot)));
    for (const word of words) {
      const clip = clipFor(word);
      if (clip)
        expect(snapshot.session!.learnFlow!.steps).toContainEqual(
          expect.objectContaining({ kind: "guess", wordId: word.id, prompt: clip.line.en, target: clip.form }),
        );
    }
  }
});

it("guesses from the film line when a word has one and from the book sentence otherwise", () => {
  const begin = (lines?: ReturnType<typeof clipLines>) =>
    beginGroupedLearn(emptySnapshot(), book.catalog, lesson, "Bài 32", "clips", 1, true, lines);
  const guesses = (snapshot: ReturnType<typeof begin>) =>
    snapshot.session!.learnFlow!.steps.filter((step) => step.kind === "guess");
  const snapshot = begin(clipLines(lesson));
  validateSnapshot(JSON.parse(JSON.stringify(snapshot)));
  for (const word of lesson) {
    const clip = clipFor(word);
    const step = guesses(snapshot).find(({ wordId }) => wordId === word.id);
    if (clip) expect(step).toMatchObject({ prompt: clip.line.en, target: clip.form, answer: word.meaning });
    else if (step) expect(word.examples.map(({ text }) => text)).toContain(step.prompt);
  }
  // The book has no sentence with the bare word "ingredient", so the film adds a guess that was missing.
  expect(guesses(begin()).some(({ wordId }) => wordId === "ingredient-32")).toBe(false);
  expect(guesses(snapshot).some(({ wordId }) => wordId === "ingredient-32")).toBe(true);
});

it("offers a sentence to write for every word in the book without touching progress", () => {
  for (const { id } of book.catalog.lessons) {
    const words = book.catalog.words.filter((word) => word.lesson === id);
    const questions = writingQuestions(book, words);
    expect(questions.map(({ wordId }) => wordId)).toEqual(words.map((word) => word.id));
    expect(questions.every(validContextQuestion)).toBe(true);
  }
  const before = emptySnapshot();
  const next = beginExerciseSession(
    before,
    book.catalog,
    writingQuestions(book, lesson.slice(0, 5)),
    "Đặt câu",
    "w",
    1,
  );
  validateSnapshot(JSON.parse(JSON.stringify(next)));
  expect(next.session?.mode).toBe("practice");
  expect(next.progress).toEqual(before.progress);
});

it("accepts the usual forms of a word in the learner's sentence", () => {
  const forms = (id: string) =>
    writingQuestions(
      book,
      book.catalog.words.filter((word) => word.id === id),
    )[0].context!.targets[0].forms;
  expect(containsForm("I forgot my keys at home.", forms("forget-32"))).toBe(true);
  expect(containsForm("The city is exciting at night.", forms("excite-32"))).toBe(true);
  expect(containsForm("We bought fresh ingredients today.", forms("ingredient-32"))).toBe(true);
  expect(containsForm("I lost my keys at home.", forms("forget-32"))).toBe(false);
  expect(containsForm("They went ahead with the sale.", forms("go-ahead-27"))).toBe(true);
  expect(containsForm("She came up with a plan.", forms("come-up-with-11"))).toBe(true);
});
