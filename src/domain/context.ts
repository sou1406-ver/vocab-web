import type { AnswerEvent, Feedback, Question, Snapshot, StudySession } from "./types";
import type { SenseCheck } from "./lexicon";

export const CONTEXT_KINDS = [
  "passage-question",
  "email-cloze",
  "collocation",
  "response-choice",
  "listen-question",
  "write-sentence",
] as const;
export type ContextKind = (typeof CONTEXT_KINDS)[number];
export interface ContextText {
  passageId: string;
  version: string;
  title: string;
  body: string;
  targets: { wordId: string; forms: string[] }[];
}
export interface ContextQuestion {
  senseCheck?: SenseCheck;
  kind: ContextKind;
  wordId: string;
  prompt: string;
  answer: string;
  options: string[];
  context?: ContextText & { models?: string[] };
}
export interface ContextEvidence {
  passageId: string;
  version: string;
  type: "recognition-in-context" | "recall-in-context" | "self-written";
  targetIds: string[];
  input?: string;
  assessment?: "again" | "okay" | "confident";
}
export const isContextKind = (kind: unknown): kind is ContextKind => CONTEXT_KINDS.some((item) => item === kind);
const text = (value: unknown, max = 200) => typeof value === "string" && !!value.trim() && value.length <= max;
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const strings = (value: unknown, max: number) =>
  Array.isArray(value) && value.length > 0 && value.length <= max && value.every((item) => text(item));
export function validContextText(value: unknown) {
  const c = object(value);
  return (
    text(c.passageId) &&
    text(c.version) &&
    text(c.title) &&
    text(c.body, 2000) &&
    Array.isArray(c.targets) &&
    c.targets.length >= 4 &&
    c.targets.length <= 6 &&
    c.targets.every((target) => text(object(target).wordId) && strings(object(target).forms, 12)) &&
    new Set(c.targets.map((target) => object(target).wordId)).size === c.targets.length
  );
}
export function validContextQuestion(value: unknown) {
  const q = object(value),
    c = object(q.context);
  if (
    !isContextKind(q.kind) ||
    q.senseCheck !== undefined ||
    !text(q.wordId) ||
    !text(q.prompt, 2000) ||
    !text(q.answer) ||
    !validContextText(c) ||
    !Array.isArray(q.options) ||
    !c.targets ||
    !(c.targets as { wordId: string }[]).some((target) => target.wordId === q.wordId)
  )
    return false;
  const choice = ["passage-question", "listen-question", "response-choice"].includes(q.kind) || q.options.length > 0;
  if (
    choice &&
    (q.options.length < 2 ||
      q.options.length > 4 ||
      !q.options.every((option) => text(option)) ||
      !q.options.includes(q.answer) ||
      new Set(q.options).size !== q.options.length)
  )
    return false;
  return (
    q.kind !== "write-sentence" ||
    (q.options.length === 0 &&
      Array.isArray(c.models) &&
      c.models.length === 2 &&
      c.models.every((model) => text(model, 500)))
  );
}
export function validContextEvidence(value: unknown, kind: unknown, correct: unknown) {
  const e = object(value);
  if (
    !isContextKind(kind) ||
    !text(e.passageId) ||
    !text(e.version) ||
    !Array.isArray(e.targetIds) ||
    e.targetIds.length > 6 ||
    !e.targetIds.every((id) => text(id)) ||
    new Set(e.targetIds).size !== e.targetIds.length
  )
    return false;
  if (kind === "write-sentence")
    return (
      correct === false &&
      e.type === "self-written" &&
      text(e.input, 1000) &&
      ["again", "okay", "confident"].includes(e.assessment as string) &&
      e.targetIds.length === 1
    );
  return (
    e.input === undefined &&
    e.assessment === undefined &&
    (kind === "collocation"
      ? ["recognition-in-context", "recall-in-context"].includes(e.type as string)
      : e.type === (kind === "email-cloze" ? "recall-in-context" : "recognition-in-context")) &&
    (correct === true ? e.targetIds.length > 0 : e.targetIds.length === 0)
  );
}
export function containsForm(input: string, forms: readonly string[]) {
  return forms.some((form) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(input),
  );
}
export function answerContext(
  snapshot: Snapshot,
  session: StudySession,
  question: ContextQuestion,
  input: string | string[],
  at: number,
  day: string,
): Snapshot {
  if (!validContextQuestion(question)) throw new Error("Bài ngữ cảnh không hợp lệ.");
  const context = question.context!;
  const writing = question.kind === "write-sentence";
  const sentence = Array.isArray(input) ? input[0]?.trim() : input.trim();
  const target = context.targets.find((item) => item.wordId === question.wordId)!;
  if (
    writing &&
    (!Array.isArray(input) ||
      !["again", "okay", "confident"].includes(input[1]) ||
      !text(sentence, 1000) ||
      sentence.split(/\s+/).length < 4 ||
      !containsForm(sentence, target.forms))
  )
    throw new Error("Viết câu ít nhất 4 từ, có từ đích hoặc dạng từ đã học.");
  const correct =
    !writing &&
    typeof input === "string" &&
    input.trim().toLowerCase().replace(/\s+/g, " ") === question.answer.trim().toLowerCase().replace(/\s+/g, " ");
  const targetIds =
    writing || correct
      ? ["passage-question", "listen-question"].includes(question.kind)
        ? context.targets.map((item) => item.wordId)
        : [question.wordId]
      : [];
  const batch =
    session.mode === "learn"
      ? new Set(
          session.questions.flatMap((item) => (!isContextQuestion(item) && !item.todayRecap ? [item.wordId] : [])),
        )
      : null;
  const evidence: ContextEvidence = {
    passageId: context.passageId,
    version: context.version,
    targetIds: batch ? targetIds.filter((id) => batch.has(id)) : targetIds,
    type: writing
      ? "self-written"
      : question.kind === "email-cloze" || (question.kind === "collocation" && question.options.length === 0)
        ? "recall-in-context"
        : "recognition-in-context",
    ...(writing ? { input: sentence, assessment: input[1] as ContextEvidence["assessment"] } : {}),
  };
  const id = `${session.id}:${session.index}`;
  const event: AnswerEvent = {
    id,
    questionId: id,
    sessionId: session.id,
    wordId: question.wordId,
    at,
    day,
    correct,
    assisted: false,
    mode: "practice",
    questionKind: question.kind,
    contentVersion: session.contentVersion,
    skill: "vocabulary",
    scoringVersion: 7,
    hintKinds: [],
    hintCount: 0,
    hintLimit: 0,
    contextEvidence: evidence,
  };
  const feedback: Feedback = { correct, assisted: false, answer: question.answer, input: sentence };
  return { ...snapshot, events: [...snapshot.events, event], session: { ...session, phase: "feedback", feedback } };
}
export const scoredAnswer = (event: Pick<AnswerEvent, "questionKind">) => event.questionKind !== "write-sentence";
export const isContextQuestion = (question: Question): question is ContextQuestion => isContextKind(question.kind);
