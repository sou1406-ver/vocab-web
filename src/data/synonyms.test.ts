import { expect, it } from "vitest";
import easy from "../../content/books/toeic-600/easy-synonyms.json";
import { normalizeAnswer } from "../domain/learning";
import { studyWords } from "../domain/lexicon";
import { books, defaultBook } from "./catalog";
import { easySynonym, makeSynonymQuestions } from "./synonyms";

const { words } = defaultBook.catalog;

it("writes each easy pair for a real word without giving the word away", () => {
  const byId = new Map(studyWords(words).map((word) => [word.id, word]));
  for (const [id, text] of Object.entries(easy)) {
    const word = byId.get(id);
    expect(word, id).toBeDefined();
    expect(normalizeAnswer(text).split(" "), id).not.toContain(normalizeAnswer(word!.text));
  }
});

it("gives the easy word and asks for the lesson word, with one right choice", () => {
  const byText = new Map(words.map((word) => [word.text, word]));
  for (const seed of ["a", "b", "c"]) {
    const questions = makeSynonymQuestions(words, words, seed);
    expect(questions.length).toBeGreaterThan(300);
    for (const { wordId, prompt, answer, options, direction } of questions) {
      expect(prompt).toBe(easySynonym(wordId));
      expect(direction).toBe("synonym");
      expect(answer).toBe(studyWords(words).find(({ id }) => id === wordId)!.text);
      expect(new Set(options.map(normalizeAnswer)).size).toBe(4);
      for (const option of options.filter((option) => option !== answer)) {
        expect(easySynonym(byText.get(option)?.id ?? ""), `${prompt}: ${option}`).not.toBe(prompt);
        expect(byText.get(option)?.synonyms ?? [], `${prompt}: ${option}`).not.toContain(prompt);
      }
    }
  }
});

it("asks nothing for a word without a written pair", () => {
  expect(makeSynonymQuestions(books[1].catalog.words, books[1].catalog.words, "a")).toEqual([]);
});
