import part5 from "../../content/books/toeic-600/part5.json";
import type { ClozeChoiceQuestion, Question } from "../domain/types";

export const OWN_VERSION = "daily-1";

export interface Part5Item {
  question: ClozeChoiceQuestion;
  /** Our own questions explain the answer. Questions from the lesson packs show the word family instead. */
  why?: string;
  vi?: string;
}

/** Written for this site; the 300 older Part 5 questions come with the lesson packs. */
export const ownPart5: readonly Part5Item[] = part5.map(({ id, wordId, prompt, options, answer, vi, why }) => ({
  question: {
    kind: "cloze-choice",
    wordId,
    prompt,
    options,
    answer,
    sourceId: `daily:part5:${id}`,
    sourceVersion: OWN_VERSION,
  },
  vi,
  why,
}));

const byId = new Map(ownPart5.map((item) => [item.question.sourceId, item]));
export const part5Note = (question: Question) =>
  question.kind === "cloze-choice" ? byId.get(question.sourceId) : undefined;
