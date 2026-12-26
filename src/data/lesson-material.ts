import type { LearnMaterial } from "../domain/learn-flow";
import type { Word } from "../domain/types";
import type { Book } from "./catalog";
import { clipLines } from "./clips";
import { reviewSentences } from "./review-sentences";
import { makeListenClozeQuestions } from "./sentences";
import { makeVerbFormQuestions } from "./verb-forms";

/** Film lines, more sentences and closing questions for a round that teaches these words. */
export function lessonMaterial(words: readonly Word[], book: Book, seed: string, canHear: boolean): LearnMaterial {
  // A word with several senses is checked sense by sense, so it gets no question outside that check.
  const plain = words.filter((word) => !word.lexeme);
  const verbs = makeVerbFormQuestions(plain, book, seed).slice(0, 2);
  const rest = plain.filter(({ id }) => !verbs.some(({ wordId }) => wordId === id));
  return {
    lines: clipLines(words),
    sentences: Object.fromEntries(
      words.map((word) => {
        const id = word.groupWordId ?? word.id;
        return [id, reviewSentences(id).map(({ en, vi }) => ({ text: en, translation: vi }))];
      }),
    ),
    extras: [...verbs, ...(canHear ? makeListenClozeQuestions(rest, book.catalog, seed).slice(0, 1) : [])],
  };
}
