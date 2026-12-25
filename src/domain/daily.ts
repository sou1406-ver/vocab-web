import { answerQuestion, beginExerciseSession, dayKey } from "./learning";
import type { AnswerEvent, Catalog, ClozeChoiceQuestion, ListeningQuestion, Snapshot } from "./types";

export type DailyKind = "part-5" | "dictation";
export const DAILY_SIZE = 5;
/** The questions and film lines are written for this book. */
export const hasDaily = (bookId: string) => bookId === "toeic-600";

const sessionPrefix = (kind: DailyKind, day: string) => `daily-${kind}-${day}-`;

/** Answers given in one daily challenge. The answer log is the only source, so another device sees the same count. */
export const dailyAnswers = (events: readonly AnswerEvent[], day: string, kind: DailyKind) =>
  events.filter(({ sessionId }) => sessionId.startsWith(sessionPrefix(kind, day)));
export const dailyCount = (events: readonly AnswerEvent[], day: string, kind: DailyKind) =>
  dailyAnswers(events, day, kind).length;

/**
 * Saves one daily answer as an ordinary practice answer: it counts for the streak, never for the review schedule.
 * It runs beside any session the learner has open and leaves that session as it was.
 */
export function answerDaily(
  snapshot: Snapshot,
  catalog: Catalog,
  kind: DailyKind,
  day: string,
  index: number,
  question: ClozeChoiceQuestion | ListeningQuestion,
  input: string,
  at = Date.now(),
): Snapshot {
  if (dayKey(at, snapshot.settings.timezone) !== day) throw new Error("Đã sang ngày mới. Hãy mở lại thử thách.");
  const id = `${sessionPrefix(kind, day)}${index}`;
  const begun = beginExerciseSession({ ...snapshot, session: null }, catalog, [question], "Thử thách", id, at);
  const { events, progress } = answerQuestion(begun, id, 0, input, false, at);
  return { ...snapshot, events, progress };
}
