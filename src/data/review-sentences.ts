import beginnerList from "../../content/books/mat-goc/review-sentences.json";
import toeicList from "../../content/books/toeic-600/review-sentences.json";
import { singleWordMatch } from "../domain/word-match";
import type { Snapshot, Word } from "../domain/types";

const list = [...toeicList, ...beginnerList];
const byWord = new Map(list.map((item) => [item.wordId, item.sentences]));
const translations = new Map(list.flatMap(({ sentences }) => sentences.map(({ en, vi }) => [en, vi] as const)));

export const reviewSentences = (wordId: string) => byWord.get(wordId) ?? [];
export const reviewTranslation = (sentence: string) => translations.get(sentence);

/**
 * Puts a sentence the learner has not met into each review question that has one. Every earlier review of the word
 * moves on to the next sentence. The word, its answer, skill and schedule stay as the review planned them.
 */
export function withReviewSentences(next: Snapshot, before: Snapshot, words: readonly Word[]): Snapshot {
  const session = next.session;
  if (session?.mode !== "review") return next;
  const questions = session.questions.map((question) => {
    const word = words.find(({ id }) => id === question.wordId);
    const sentences = byWord.get(question.wordId);
    if (!word || !sentences || question.senseCheck || !["meaning", "cloze", "recall"].includes(question.kind))
      return question;
    const turn = before.events.filter((event) => event.wordId === word.id && event.mode === "review").length;
    const { en } = sentences[turn % sentences.length];
    if (question.kind === "meaning") return { ...question, prompt: `${word.text}\n${en}` };
    const match = singleWordMatch(en, word.text);
    if (!match) return question;
    return {
      wordId: word.id,
      kind: "cloze" as const,
      prompt: `${en.slice(0, match.start)}________${en.slice(match.end)}`,
      answer: word.text,
      options: [] as [],
    };
  });
  return { ...next, session: { ...session, questions } };
}
