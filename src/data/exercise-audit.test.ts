import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeLearnFlow } from "../domain/learn-flow";
import { normalizeAnswer } from "../domain/learning";
import { studyWords } from "../domain/lexicon";
import { confusableWords, meaningsOverlap } from "../domain/meanings";
import type { ClozeChoiceQuestion, Question, Word } from "../domain/types";
import { books } from "./catalog";
import { exerciseEntry, validateClozePack } from "./cloze";
import { previewFormats, previewQuestions } from "./preview-questions";

const pack = (book: (typeof books)[number], lessonId: number): ClozeChoiceQuestion[] => {
  const entry = exerciseEntry(book, lessonId)!;
  return validateClozePack(
    JSON.parse(readFileSync(new URL(`../../public${entry.url}`, import.meta.url), "utf8")),
    entry,
    book.catalog,
  );
};
const byText = (words: readonly Word[]) => new Map(words.map((word) => [normalizeAnswer(word.text), word]));

describe.each(books.map((book) => [book.id, book] as const))("exercises of %s", (_, book) => {
  const words = studyWords(book.catalog.words);
  const byId = new Map(words.map((word) => [word.id, word]));

  it("have one right answer in every lesson", () => {
    const problems: string[] = [];
    for (const lesson of book.catalog.lessons) {
      const authored = pack(book, lesson.id);
      const local = byText(words.filter((word) => word.lesson === lesson.id));
      for (const [format] of previewFormats)
        for (const question of previewQuestions(format, book, lesson, authored, "audit") as Question[]) {
          const word = byId.get(question.wordId)!;
          const where = `${lesson.id} ${question.kind} ${question.wordId}`;
          const options: readonly string[] = question.options ?? [];
          if (!options.length) continue;
          if (options.length !== 4) problems.push(`${where}: ${options.length} options`);
          if (new Set(options.map(normalizeAnswer)).size !== options.length) problems.push(`${where}: repeated option`);
          const wrong = options.filter((option) => option !== question.answer);
          if (wrong.length !== options.length - 1) problems.push(`${where}: answer missing`);
          if (question.kind === "meaning" && wrong.some((option) => meaningsOverlap(option, word.meaning)))
            problems.push(`${where}: overlapping meaning`);
          if (question.kind === "cloze-choice" || question.kind === "word-choice")
            for (const option of wrong) {
              const other = local.get(normalizeAnswer(option));
              if (other && confusableWords(word, other)) problems.push(`${where}: "${option}" also fits`);
            }
        }
    }
    expect(problems).toEqual([]);
  });

  it("guess and listen steps give one right choice and do not repeat the same three distractors", () => {
    const problems: string[] = [];
    for (const lesson of book.catalog.lessons) {
      const taught = book.catalog.words.filter((word) => word.lesson === lesson.id);
      const wrongSets = new Set<string>();
      for (const step of makeLearnFlow(taught.slice(0, 10), book.catalog.words, `audit-${lesson.id}`).steps) {
        if (step.kind !== "guess" && step.kind !== "listen") continue;
        const wrong = step.choices.filter((choice) => choice !== step.answer);
        if (wrong.length !== (step.kind === "guess" ? 3 : 2)) problems.push(`${step.wordId} ${step.kind}: too few`);
        if (step.kind === "guess") {
          wrongSets.add([...wrong].sort().join("|"));
          if (wrong.some((choice) => meaningsOverlap(choice, step.answer))) problems.push(`${step.wordId}: overlap`);
        }
      }
      if (wrongSets.size < 5) problems.push(`lesson ${lesson.id}: distractors repeat`);
    }
    expect(problems).toEqual([]);
  });
});

it("keeps the corrected Part 5 answers", () => {
  const book = books.find(({ id }) => id === "toeic-600")!;
  const answer = (lesson: number, n: number) =>
    pack(book, lesson).find(({ sourceId }) => sourceId === `v1:part5:${lesson}:${n}`)?.answer;
  expect([10, 11, 12, 14, 15].map((n) => answer(14, n))).toEqual([
    "basis",
    "benefits",
    "compensated",
    "negotiations",
    "retires",
  ]);
  expect([12, 13, 14, 15].map((n) => answer(19, n))).toEqual(["estimating", "imposition", "mistakes", "promptly"]);
  expect(answer(15, 12)).toBe("dedication");
});
