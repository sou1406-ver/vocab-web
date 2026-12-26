import type { Snapshot, StudySession } from "./types";

const unfinished = (session: StudySession | null | undefined) =>
  session && session.phase !== "complete" ? session : null;

/** The lesson or review still under way, whether on screen or set aside for a practice round. */
export function openLesson({ session, parked }: Pick<Snapshot, "session" | "parked">): StudySession | null {
  const current = unfinished(session);
  return (current?.mode === "practice" ? null : current) ?? unfinished(parked);
}

/** The practice round still under way. Starting anything else closes it; its answers are already saved. */
export function openPractice({ session }: Pick<Snapshot, "session">): StudySession | null {
  const current = unfinished(session);
  return current?.mode === "practice" ? current : null;
}

export const anyOpenSession = (snapshot: Pick<Snapshot, "session" | "parked">) =>
  openPractice(snapshot) ?? openLesson(snapshot);
