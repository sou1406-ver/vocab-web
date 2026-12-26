import { normalizeAnswer } from "../domain/learning";
import { posLabel } from "../domain/pos";
import type { Catalog, Question, Word } from "../domain/types";

export interface ChoiceNote {
  /** The English word behind the learner's answer. */
  text: string;
  pos: string;
  meaning: string;
  /** Set when the sentence needs another part of speech than the one chosen. */
  needs?: string;
}
type Form = Pick<Word, "text" | "pos" | "meaning">;

// Only endings that leave one reading. "assured" or "estimate" can be a verb in one sentence and not in another.
const plainEnding = /(?:ly|tion|sion|ment|ness|ity|ance|ence|ship|able|ible|ive|ous|ful)$/;

const cache = new WeakMap<readonly Word[], Map<string, Form>>();
function formsOf(words: readonly Word[]) {
  let forms = cache.get(words);
  if (!forms) {
    forms = new Map();
    // Taught words win over family forms with the same spelling.
    for (const form of [...words, ...words.flatMap((word) => word.family)]) {
      const key = normalizeAnswer(form.text);
      if (key && !forms.has(key)) forms.set(key, form);
    }
    cache.set(words, forms);
  }
  return forms;
}

/** What the learner's wrong answer actually means, or null when the book does not teach that word. */
export function explainChoice(question: Question, input: string, word: Word, catalog: Catalog): ChoiceNote | null {
  if (typeof question.answer !== "string" || normalizeAnswer(input) === normalizeAnswer(question.answer)) return null;
  if (question.kind === "meaning" || question.kind === "listen-meaning") {
    const owner = catalog.words.find(({ id, meaning }) => id !== word.id && meaning === input);
    return owner ? { text: owner.text, pos: owner.pos, meaning: owner.meaning } : null;
  }
  const family = [word, ...word.family];
  const find = (text: string): Form | undefined =>
    family.find((form) => normalizeAnswer(form.text) === normalizeAnswer(text)) ??
    formsOf(catalog.words).get(normalizeAnswer(text));
  const chosen = find(input);
  if (!chosen?.meaning.trim()) return null;
  const right =
    question.kind === "word-form" || question.kind === "word-form-choice" ? find(question.answer) : undefined;
  return {
    text: chosen.text,
    pos: chosen.pos,
    meaning: chosen.meaning,
    ...(right && plainEnding.test(normalizeAnswer(right.text)) && posLabel(right.pos) !== posLabel(chosen.pos)
      ? { needs: right.pos }
      : {}),
  };
}
