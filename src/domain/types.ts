import type { Lexeme, SenseCheck } from "./lexicon";
import type { ContextEvidence, ContextQuestion, ContextText } from "./context";

export interface Word {
  id: string;
  lesson: number;
  text: string;
  pos: string;
  ipa: string;
  meaning: string;
  definition: string;
  examples: { text: string; translation: string }[];
  family: { text: string; pos: string; meaning: string; parts?: string[] }[];
  synonyms: string[];
  antonyms: string[];
  parts: string[];
  /** Other uses the book teaches under the same headword, shown next to the meaning and never asked. */
  also?: { pos: string; meaning: string; definition?: string }[];
  lexeme?: Lexeme;
  learningItems?: { id: string; senseId: string }[];
  senseId?: string;
  groupWordId?: string;
}
export interface Lesson {
  id: number;
  title: string;
  translation: string;
  topicId: string;
}
export interface Topic {
  id: string;
  title: string;
  english: string;
}
export interface Catalog {
  version: string;
  words: Word[];
  lessons: Lesson[];
  topics: Topic[];
}
export interface WordProgress {
  groupWordId?: string;
  startedAt: number;
  startedDay: string;
  box: number;
  dueAt: number;
  correct: number;
  incorrect: number;
  reviewedDay?: string;
  tested: boolean;
  policyVersion: 1;
}
export type SessionMode = "learn" | "review" | "practice";
interface QuestionBase {
  senseCheck?: SenseCheck;
  todayRecap?: true;
  wordId: string;
  prompt: string;
  answer: string;
}
export type ClozeChoiceQuestion = QuestionBase & {
  kind: "cloze-choice" | "word-form-choice";
  options: string[];
  sourceId: string;
  sourceVersion: string;
};
export type RecognitionQuestion = QuestionBase & { kind: "meaning" | "word-choice"; options: string[] };
export type SynonymQuestion = QuestionBase & {
  kind: "synonym-choice" | "synonym-context";
  options: string[];
  direction?: "synonym" | "antonym";
  target?: string;
  sourceId?: string;
  sourceVersion?: string;
};
export type WordFormQuestion = QuestionBase & {
  kind: "word-form";
  options?: [];
  // Conjugation questions explain the form and translate the sentence once answered.
  note?: string;
  translation?: string;
  sourceId?: string;
  sourceVersion?: string;
};
export type BuildQuestion = Omit<QuestionBase, "answer"> & {
  kind: "build";
  answer: string[];
  tiles: string[];
  form?: string;
  sourceId?: string;
  sourceVersion?: string;
  options?: [];
};
// Sentence pieces to put back in order; the prompt is the Vietnamese meaning.
export type ArrangeQuestion = Omit<QuestionBase, "answer"> & {
  kind: "arrange";
  answer: string[];
  tiles: string[];
  sourceId: string;
  sourceVersion: string;
  options?: [];
};
export type MatchQuestion = QuestionBase & {
  kind: "match";
  groupId?: string;
  sourceId?: string;
  sourceVersion?: string;
  options?: [];
};
export type ListeningQuestion = QuestionBase & {
  sourceId?: string;
  sourceVersion?: string;
} & (
    | { kind: "listen-choice" | "listen-meaning"; options: string[] }
    | { kind: "listen-type"; options?: [] }
    | { kind: "listen-cloze"; options?: []; translation?: string }
  );
export type Question =
  | ContextQuestion
  | ClozeChoiceQuestion
  | RecognitionQuestion
  | SynonymQuestion
  | WordFormQuestion
  | BuildQuestion
  | ArrangeQuestion
  | MatchQuestion
  | ListeningQuestion
  // Empty options are a schema-2 compatibility field, never selectable answers.
  | (QuestionBase & { kind: "cloze"; options?: [] })
  | (QuestionBase & { kind: "recall"; options?: [] });
export interface Feedback {
  correct: boolean;
  answer: string;
  assisted: boolean;
  input: string;
  selectedParts?: string[];
}
export type SemanticHint = { kind: "example" | "definition" | "synonym"; value: string };
export type StudyHint =
  | SemanticHint
  | { kind: "letter"; value: number }
  | { kind: "prefix" | "suffix"; value: number[] }
  | { kind: "pronunciation"; value?: never }
  | { kind: "eliminate"; value: string[] };
export type StudyHintKind = StudyHint["kind"];

export interface StudySession {
  learnFlow?: import("./learn-flow").LearnFlow;
  contextPrelude?: ContextText & { read: boolean };
  progressBaseline?: import("./study-progress").StudyBaseline;
  id: string;
  contentVersion: string;
  title: string;
  mode: SessionMode;
  questions: Question[];
  index: number;
  phase: "learn" | "question" | "feedback" | "complete";
  feedback: Feedback | null;
  startedAt: number;
  finishedAt?: number;
  peeked?: boolean;
  revealed?: number[];
  hints?: StudyHint[];
  returnTo?: string;
  matchMistakes?: number[];
}
export interface AnswerEvent {
  contextEvidence?: ContextEvidence;
  senseCheck?: SenseCheck;
  id: string;
  sessionId: string;
  wordId: string;
  at: number;
  day: string;
  correct: boolean;
  assisted: boolean;
  mode: SessionMode;
  // Optional only for historical events. New answers always record these fields.
  questionId?: string;
  questionKind?: Question["kind"];
  contentVersion?: string;
  skill?: "vocabulary";
  scoringVersion?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  hintKinds?: StudyHintKind[];
  sourceQuestionId?: string;
  sourceVersion?: string;
  hintCount?: number;
  direction?: "synonym" | "antonym";
  hintLimit?: number;
}
export interface SessionSummary {
  id: string;
  title: string;
  mode: SessionMode;
  at: number;
  correct: number;
  total: number;
  finished: boolean;
}
export interface Snapshot {
  cultivationSeen?: number[];
  schemaVersion: 2;
  revision: number;
  settings: {
    name: string;
    dailyNew: number;
    timezone: string;
    theme: "light" | "dark" | "system";
    avatarSeed?: string;
    deepRoots?: boolean;
    shortLearn?: boolean;
    /** New words open on their card; the guess before it is left out. */
    skipGuess?: boolean;
    // Book shown on Today/Lessons/Progress. Absent in older snapshots, which means the default book.
    bookId?: string;
  };
  progress: Record<string, WordProgress>;
  events: AnswerEvent[];
  session: StudySession | null;
  /** A lesson or review set aside while a practice round is open. Kept on this device, like `session`. */
  parked?: StudySession;
  history: SessionSummary[];
  customWords: Word[];
  imports: string[];
  legacyArchives: unknown[];
  savedWords?: string[];
}
