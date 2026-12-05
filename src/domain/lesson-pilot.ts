import { advanceSession, answerQuestion, beginExerciseSession } from "./learning";
import type { Catalog, Question, Snapshot, Word } from "./types";

export type LessonStatus = "draft" | "reviewed";
export const lessonStages = ["words", "context", "families", "listening", "reading"] as const;
export type LessonStage = (typeof lessonStages)[number];
export const lessonLabels: Record<LessonStage, string> = {
  words: "Words to Learn",
  context: "Words in Context",
  families: "Word Families",
  listening: "Listening",
  reading: "Reading",
};

export interface LessonQuestion {
  prompt: string;
  options: string[];
  answer: string;
  wordId?: string;
  kind?: "closest-meaning";
}

export interface LessonWord {
  wordId: string;
  pos: string;
  definitionEn: string;
  glossVi: string;
  examples: { en: string; vi: string }[];
}

export interface LessonPilot {
  lesson: number;
  words: { status: LessonStatus; items: LessonWord[] };
  context: {
    status: LessonStatus;
    title: string;
    passage: string;
    vi: string;
    wordBank: { wordId: string; form: string }[];
  };
  families: {
    status: LessonStatus;
    items: { wordId: string; forms: { pos: string; form: string; sentenceEn: string; sentenceVi: string }[] }[];
    part5: LessonQuestion[];
  };
  listening: {
    status: LessonStatus;
    part2: LessonQuestion[];
    part3: { dialogue: { speaker: "A" | "B"; text: string }[]; questions: LessonQuestion[] };
    part4: { talk: string; questions: LessonQuestion[] };
  };
  reading: {
    status: LessonStatus;
    part6: { passage: string; blanks: LessonQuestion[] };
    part7: { title: string; document: string; questions: LessonQuestion[] };
  };
}

export function withLessonWord(word: Word, content?: LessonWord): Word {
  return content
    ? {
        ...word,
        pos: content.pos,
        definition: content.definitionEn,
        meaning: content.glossVi,
        examples: content.examples.map(({ en, vi }) => ({ text: en, translation: vi })),
      }
    : word;
}

export function lessonQuestionGroups(pilot: LessonPilot, stage: LessonStage): LessonQuestion[] {
  switch (stage) {
    case "words":
      return [];
    case "context":
      return pilot.context.wordBank.map(({ wordId, form }, index) => ({
        prompt: `Blank ${index + 1}`,
        wordId,
        answer: form,
        options: pilot.context.wordBank.map((item) => item.form),
      }));
    case "families":
      return pilot.families.part5;
    case "listening":
      return [...pilot.listening.part2, ...pilot.listening.part3.questions, ...pilot.listening.part4.questions];
    case "reading":
      return [...pilot.reading.part6.blanks, ...pilot.reading.part7.questions];
  }
}

// Stage scores include comprehension questions. Only vocabulary targets create practice events.
export function recordLessonEvidence(
  snapshot: Snapshot,
  catalog: Catalog,
  stage: LessonStage,
  questions: readonly LessonQuestion[],
  selections: readonly string[],
  attemptId: string,
  at = Date.now(),
): Snapshot {
  if (snapshot.events.some((event) => event.sessionId === attemptId)) return snapshot;
  const wordIds = new Set(catalog.words.map(({ id }) => id));
  const targeted = questions.flatMap((question, index) => {
    if (!question.wordId || !wordIds.has(question.wordId)) return [];
    const practice: Question = {
      kind: "word-choice",
      wordId: question.wordId,
      prompt: question.prompt,
      answer: question.answer,
      options: [],
    };
    return [{ practice, input: selections[index] ?? "" }];
  });
  if (!targeted.length) return snapshot;
  let next = beginExerciseSession(
    { ...snapshot, session: null },
    catalog,
    targeted.map(({ practice }) => practice),
    lessonLabels[stage],
    attemptId,
    at,
  );
  for (const [index, { input }] of targeted.entries()) {
    next = answerQuestion(next, attemptId, index, input, false, at);
    next = advanceSession(next, attemptId, index, at);
  }
  return { ...snapshot, events: next.events, progress: next.progress, history: next.history };
}
