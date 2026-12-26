import type { Question, Word } from "./types";

export type ListeningKind = "listen-choice" | "listen-type" | "listen-meaning" | "listen-cloze";
export type TypedKind = "recall" | "cloze" | "word-form" | "listen-type" | "listen-cloze";
export type TilesKind = "build" | "arrange";

const LISTENING: readonly string[] = [
  "listen-choice",
  "listen-type",
  "listen-meaning",
  "listen-cloze",
] satisfies ListeningKind[];
const TYPED: readonly string[] = ["recall", "cloze", "word-form", "listen-type", "listen-cloze"] satisfies TypedKind[];

export const isListeningKind = (kind: unknown): kind is ListeningKind => LISTENING.includes(kind as string);
export const isTypedKind = (kind: unknown): kind is TypedKind => TYPED.includes(kind as string);
export const isTilesKind = (kind: unknown): kind is TilesKind => kind === "build" || kind === "arrange";

/** What a listening question plays: the whole sentence, or the word itself. */
export function audioText(question: Question, word: Pick<Word, "text"> | undefined) {
  if (question.kind === "listen-cloze") return question.prompt.replace(/_{3,}/, () => question.answer);
  if (question.kind === "listen-meaning") return word?.text ?? "";
  return typeof question.answer === "string" ? question.answer : "";
}
