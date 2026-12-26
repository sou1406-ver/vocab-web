import { shuffleSeeded } from "./random";
import type { Question, StudySession } from "./types";

export const PRACTICE_ROUTE = "/practice";
export const questionKey = (question: Question) => `${question.kind}:${question.wordId}:${question.prompt}`;

/** True while the missed question on screen has another turn waiting later in this round. */
export function comesBack(session: StudySession) {
  if (session.returnTo !== PRACTICE_ROUTE) return false;
  const key = questionKey(session.questions[session.index]);
  return session.questions.slice(session.index + 1).some((question) => questionKey(question) === key);
}

/** In a Luyện tập round, a missed question comes back once at the end, with its choices in a new order. */
export function repeatMissed(session: StudySession): StudySession {
  if (session.mode !== "practice" || session.returnTo !== PRACTICE_ROUTE || session.feedback?.correct !== false)
    return session;
  const question = session.questions[session.index];
  const key = questionKey(question);
  if (question.kind === "match" || session.questions.filter((item) => questionKey(item) === key).length > 1)
    return session;
  const seed = `${session.id}:${session.index}:again`;
  const again = {
    ...question,
    ...(question.options?.length ? { options: shuffleSeeded<string>(question.options, seed) } : {}),
    ...("tiles" in question ? { tiles: shuffleSeeded(question.tiles, seed) } : {}),
  } as Question;
  return { ...session, questions: [...session.questions, again] };
}
