"use client";
import { wordsById } from "../data/catalog";
import { useApp } from "../state/provider";

export function WrittenSentences() {
  const { data } = useApp();
  const events = data.events
    .filter((event) => event.contextEvidence?.type === "self-written")
    .slice(-10)
    .reverse();
  if (!events.length) return null;
  const labels = { again: "Cần viết lại", okay: "Tạm ổn", confident: "Tự tin" };
  return (
    <section className="panel" aria-labelledby="written-sentences-title">
      <h2 id="written-sentences-title">Câu bạn đã viết</h2>
      <p className="muted">10 câu gần nhất · tự đánh giá không thay đổi lịch ôn.</p>
      {events.map((event) => (
        <details key={event.id}>
          <summary lang="en">{event.contextEvidence!.input}</summary>
          <p className="muted">
            {event.day} · {labels[event.contextEvidence!.assessment!]}
            {wordsById.has(event.wordId) && (
              <>
                {" "}
                · <span lang="en">{wordsById.get(event.wordId)!.text}</span>
              </>
            )}
          </p>
        </details>
      ))}
    </section>
  );
}
