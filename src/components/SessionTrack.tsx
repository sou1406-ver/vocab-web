import type { AnswerEvent, StudySession } from "../domain/types";
import { ProgressBar } from "../shared/ui";

const MAX_DOTS = 40;

/** One mark per question, coloured by how it went, so a round shows what is behind and what is left. */
export function SessionTrack({ session, events }: { session: StudySession; events: readonly AnswerEvent[] }) {
  const { questions, index, phase, id } = session;
  const value = ((index + Number(phase === "feedback")) / questions.length) * 100;
  if (questions.length > MAX_DOTS) return <ProgressBar value={value} label="Tiến độ lượt học" />;
  const results = new Map(events.map((event) => [event.id, event.correct]));
  return (
    <div
      className="session-track"
      role="progressbar"
      aria-label="Tiến độ lượt học"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {questions.map((_, position) => {
        const result = results.get(`${id}:${position}`);
        const state = result === undefined ? (position === index ? "now" : undefined) : result ? "right" : "wrong";
        return <i key={position} data-state={state} />;
      })}
    </div>
  );
}
