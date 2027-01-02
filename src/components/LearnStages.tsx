const stages = ["Gặp từ mới", "Flashcard", "Gõ lại"];

/** Where the learner is in a lesson round. */
export function LearnStages({ current }: { current: number }) {
  return (
    <ol className="learn-stages" aria-label="Các chặng của lượt học">
      {stages.map((stage, index) => (
        <li key={stage} data-done={index < current || undefined} aria-current={index === current ? "step" : undefined}>
          <span aria-hidden="true">{index < current ? "✓" : index + 1}</span>
          {stage}
        </li>
      ))}
    </ol>
  );
}
