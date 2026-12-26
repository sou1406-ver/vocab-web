import beginner from "../../content/books/mat-goc/verb-forms.json";
import toeic from "../../content/books/toeic-600/verb-forms.json";
import { shuffleSeeded } from "../domain/random";
import type { Word, WordFormQuestion } from "../domain/types";
import type { Book } from "./catalog";

const notes = {
  s: "Hiện tại đơn, chủ ngữ số ít: động từ thêm -s/-es.",
  past: "Quá khứ đơn: việc đã xong ở một lúc rõ ràng trong quá khứ.",
  pp: "Hiện tại hoàn thành: have/has + V3.",
  ing: "Hiện tại tiếp diễn: am/is/are + V-ing.",
  base: "Sau to, động từ khuyết thiếu hoặc trợ động từ: động từ nguyên mẫu.",
  pass: "Bị động: be + V3.",
  ger: "Sau giới từ hoặc stop: động từ thêm -ing.",
} as const;
interface VerbForm {
  wordId: string;
  form: keyof typeof notes;
  sentence: string;
  answer: string;
  translation: string;
}
const books: Readonly<Record<string, readonly VerbForm[]>> = {
  "toeic-600": toeic as VerbForm[],
  "mat-goc": beginner as VerbForm[],
};

export const verbForms = (bookId: string) => books[bookId] ?? [];

/** Conjugation: type the form of the verb in brackets that the sentence needs. */
export function makeVerbFormQuestions(words: readonly Word[], book: Book, seed: string): WordFormQuestion[] {
  const byId = new Map(words.map((word) => [word.id, word]));
  const questions = verbForms(book.id).flatMap(
    ({ wordId, form, sentence, answer, translation }): WordFormQuestion[] => {
      const word = byId.get(wordId);
      if (!word) return [];
      return [
        {
          kind: "word-form",
          wordId,
          prompt: `${sentence} (${word.text})`,
          answer,
          options: [],
          sourceId: `verb:${wordId}`,
          sourceVersion: book.catalog.version,
          note: notes[form],
          translation,
        },
      ];
    },
  );
  return shuffleSeeded(questions, `${seed}:verbs`);
}
