import { dayKey, INTERVALS, nextDue } from "./learning";
import { schedulesAnswer } from "./sense-check";
import type { AnswerEvent, Question } from "./types";

/*
 * The review schedule (LEARNING-CONTRACTS §13), shared by live answers, the two-skill replay and sync.
 * - Six steps: INTERVALS. A right answer on a due word moves one step up.
 * - A miss moves one step down; a miss on two answered days in a row goes back to the first step.
 * - An answer that needed too much help keeps the step and is booked again.
 * - Only one answer per day moves a word, whichever mode it came from.
 */

/** Practice answers given before this shipped were promised not to touch the schedule. */
export const PRACTICE_COUNTS_SINCE = Date.parse("2026-12-26T19:30:00+07:00");
/** Practice kinds that test the word itself; pairing, assembling and synonym rounds test something else. */
const PRACTICE_KINDS: readonly (Question["kind"] | undefined)[] = [
  "recall",
  "cloze",
  "word-form",
  "listen-type",
  "listen-cloze",
  "meaning",
  "word-choice",
  "cloze-choice",
  "word-form-choice",
  "listen-choice",
  "listen-meaning",
];

export function countsForSchedule(event: AnswerEvent) {
  if (!schedulesAnswer(event)) return false;
  if (event.mode !== "practice") return true;
  return (
    event.at >= PRACTICE_COUNTS_SINCE &&
    PRACTICE_KINDS.includes(event.questionKind) &&
    !event.sessionId.startsWith("daily-")
  );
}

interface Slot {
  box: number;
  dueAt: number;
  reviewedDay?: string;
}
type Answer = Pick<AnswerEvent, "correct" | "assisted">;

/** The new place in the schedule, or null when this answer does not move it. */
export function reschedule(
  slot: Slot,
  { correct, assisted }: Answer,
  missedBefore: boolean,
  at: number,
  timezone: string,
): Required<Slot> | null {
  const day = dayKey(at, timezone);
  const missed = !correct && !assisted;
  if (slot.reviewedDay === day || (!missed && slot.dueAt > at)) return null;
  const box = missed
    ? missedBefore
      ? 1
      : Math.max(1, slot.box - 1)
    : correct && !assisted
      ? Math.min(INTERVALS.length, slot.box + 1)
      : Math.max(1, slot.box);
  return { box, dueAt: nextDue(at, INTERVALS[box - 1], timezone), reviewedDay: day };
}

/** Whether the word was missed on the last earlier day it was answered without heavy help. */
export function missedLastDay(events: readonly AnswerEvent[], event: AnswerEvent) {
  let day: string | undefined;
  for (let index = events.length - 1; index >= 0; index--) {
    const past = events[index];
    if (past.wordId !== event.wordId || past.day >= event.day || past.assisted || !countsForSchedule(past)) continue;
    if (day !== undefined && past.day !== day) return false;
    if (!past.correct) return true;
    day = past.day;
  }
  return false;
}
