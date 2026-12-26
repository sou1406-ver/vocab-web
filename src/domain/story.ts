import { answerQuestion, beginExerciseSession, dayKey } from "./learning";
import type { AnswerEvent, Catalog, Question, Snapshot } from "./types";

/** The calendar opens here; earlier days have no passage. */
export const FIRST_STORY_DAY = "2026-12-01";
const DAY = 86_400_000;
const PREFIX = "story-";

export type StoryDay = "done" | "late";
export interface StoryAnswer {
  question: Question;
  input: string;
  /** Letters opened with the hint button. */
  revealed?: number[];
}

export const isStoryDay = (day: string, today: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && day >= FIRST_STORY_DAY && day <= today;

/** The passages go round in order, one a day. */
export const storyIndex = (day: string, count: number) =>
  Math.round((Date.parse(day) - Date.parse(FIRST_STORY_DAY)) / DAY) % count;

/**
 * Which days are finished, read from the answer log so every device agrees. The first answers are saved together when
 * the passage is filled in, so one answer is enough. A day finished later is "late": it fills the calendar only, the
 * streak counts the day the answers were given.
 */
export function storyDays(events: readonly AnswerEvent[]): Map<string, StoryDay> {
  const days = new Map<string, StoryDay>();
  for (const { sessionId, day: answered } of events) {
    if (!sessionId.startsWith(PREFIX)) continue;
    const day = sessionId.slice(PREFIX.length, PREFIX.length + 10);
    if (answered === day) days.set(day, "done");
    else if (!days.has(day)) days.set(day, "late");
  }
  return days;
}

/**
 * Saves answers given in a passage. A word met for the first time is learned and gets its first review tomorrow; any
 * other word is practised, which moves its schedule when it is due. An open lesson stays as it was.
 */
export function answerStory(
  snapshot: Snapshot,
  catalog: Catalog,
  day: string,
  answers: readonly StoryAnswer[],
  at = Date.now(),
): Snapshot {
  if (!isStoryDay(day, dayKey(at, snapshot.settings.timezone))) throw new Error("Ngày này chưa có thử thách.");
  return answers.reduce((current, { question, input, revealed = [] }) => {
    const order = current.events.filter(({ sessionId }) => sessionId.startsWith(`${PREFIX}${day}-`)).length;
    const id = `${PREFIX}${day}-${order}`;
    const begun = beginExerciseSession({ ...current, session: null }, catalog, [question], "Thử thách ngày", id, at);
    const mode = current.progress[question.wordId]?.tested ? "practice" : "learn";
    const { events, progress } = answerQuestion(
      { ...begun, session: { ...begun.session!, mode, revealed } },
      id,
      0,
      input,
      false,
      at,
    );
    return { ...current, events, progress };
  }, snapshot);
}
