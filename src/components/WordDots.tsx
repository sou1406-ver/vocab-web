import { memo } from "react";
import type { LessonOverview } from "../features/lessons-overview";

export const WordDots = memo(function WordDots({
  dots,
  learned,
  due,
}: Pick<LessonOverview, "dots" | "learned" | "due">) {
  return (
    <span className="lessons-dots" role="img" aria-label={`${learned}/${dots.length} từ đã học, ${due} từ đến hạn`}>
      {dots.map(({ wordId, state }) => (
        <span className="lessons-dot" data-word-id={wordId} data-state={state} aria-hidden="true" key={wordId} />
      ))}
    </span>
  );
});
