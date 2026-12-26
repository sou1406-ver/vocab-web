import { expect, it } from "vitest";
import { beginGroupedLearn, emptySnapshot } from "../domain/learning";
import { activeBook, bookById, bookOfWord, defaultBook } from "./catalog";
import { clipFor, clipLines } from "./clips";
import { writingQuestions } from "./passages";
import { reviewTranslation } from "./review-sentences";
import reviews from "../../content/books/mat-goc/review-sentences.json";
import { validateSnapshot } from "./validation";

const book = bookById("mat-goc")!;
const { lessons, words } = book.catalog;

it("adds the beginner book without changing the default one", () => {
  expect(defaultBook.id).toBe("toeic-600");
  expect(activeBook(emptySnapshot().settings).id).toBe("toeic-600");
  expect(activeBook({ ...emptySnapshot().settings, bookId: "mat-goc" })).toBe(book);
  expect(words.every(({ id }) => bookOfWord(id) === book)).toBe(true);
});

it("gives every lesson film moments, sentences to write and new sentences for reviews", () => {
  const reviewed = new Map(reviews.map((item) => [item.wordId, item.sentences]));
  for (const { id } of lessons) {
    const own = words.filter((word) => word.lesson === id);
    expect(own).toHaveLength(10);
    // The first five words are one sitting, so a film has to be among them.
    expect(own.slice(0, 5).some((word) => clipFor(word))).toBe(true);
    expect(writingQuestions(book, own)).toHaveLength(10);
    for (const word of own) expect(reviewed.get(word.id)?.every(({ en }) => reviewTranslation(en))).toBe(true);
    const snapshot = beginGroupedLearn(emptySnapshot(), book.catalog, own, "Bài", "s", 1, { lines: clipLines(own) });
    validateSnapshot(JSON.parse(JSON.stringify(snapshot)));
    const guesses = snapshot.session!.learnFlow!.steps.filter((step) => step.kind === "guess");
    expect(guesses).toHaveLength(10);
  }
});

it("teaches one clear meaning per word", () => {
  expect(new Set(words.map(({ meaning }) => meaning)).size).toBe(words.length);
});
