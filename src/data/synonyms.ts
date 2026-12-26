import easy from "../../content/books/toeic-600/easy-synonyms.json";
import { distractorPool, type TestedProgress } from "../domain/distractors";
import { studyWords } from "../domain/lexicon";
import { normalizeAnswer } from "../domain/learning";
import { meaningsOverlap } from "../domain/meanings";
import { shuffleSeeded } from "../domain/random";
import type { SynonymQuestion, Word } from "../domain/types";
import { catalogFor } from "./catalog";

const easyWords = new Map(Object.entries(easy));
export const easySynonym = (wordId: string) => easyWords.get(wordId);

const terms = (word: Word) =>
  new Set([word.text, ...word.synonyms.flatMap((value) => value.split(/[;,]/))].map(normalizeAnswer).filter(Boolean));

/**
 * An easy word or phrase is given and the answer is the lesson word it stands for, never the other way round. Only the
 * pairs written in easy-synonyms.json are asked, because the synonym lists of the book hold many harder or looser words.
 */
export function makeSynonymQuestions(
  words: readonly Word[],
  all: readonly Word[],
  sessionId: string,
  progress: TestedProgress = {},
): SynonymQuestion[] {
  const candidates = studyWords(all).map((word) => ({ word, terms: terms(word) }));
  const termsOf = new Map(candidates.map((entry) => [entry.word.id, entry.terms]));
  return studyWords(words).flatMap((word): SynonymQuestion[] => {
    const prompt = easySynonym(word.id);
    if (!prompt) return [];
    const own = new Set([...terms(word), normalizeAnswer(prompt)]);
    const family = new Set(word.family.map(({ text }) => normalizeAnswer(text)));
    const taken = new Set<string>();
    const wrong = distractorPool(word, studyWords(all), progress, sessionId).filter((candidate) => {
      const text = normalizeAnswer(candidate.text);
      const others = [...(termsOf.get(candidate.id) ?? []), normalizeAnswer(easySynonym(candidate.id) ?? "")];
      if (taken.has(text) || family.has(text) || others.some((term) => own.has(term))) return false;
      if (meaningsOverlap(candidate.meaning, word.meaning)) return false;
      taken.add(text);
      return true;
    });
    if (wrong.length < 3) return [];
    const sourceId = `synonym-choice:${word.id}:easy`;
    return [
      {
        kind: "synonym-choice",
        wordId: word.id,
        prompt,
        answer: word.text,
        options: shuffleSeeded(
          [word.text, ...wrong.slice(0, 3).map(({ text }) => text.trim())],
          `${sessionId}:${sourceId}:options`,
        ),
        direction: "synonym",
        sourceId,
        sourceVersion: catalogFor(word.id).version,
      },
    ];
  });
}
