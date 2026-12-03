import { memo } from "react";
import type { LessonOverview } from "../domain/lesson-overview";

export const WordDots = memo(function WordDots({
  dots,
  learned,
  due,
}: Pick<LessonOverview, "dots" | "learned" | "due">) {
  return (
    <span className="word-dots" role="img" aria-label={`${learned}/${dots.length} từ đã học, ${due} từ đến hạn`}>
      {dots.map((dot) => (
        <span
          className="word-dot"
          key={dot.wordId}
          data-word-id={dot.wordId}
          data-state={dot.state}
          aria-hidden="true"
        />
      ))}
    </span>
  );
});

export function WordPreview({ words }: { words: LessonOverview["words"] }) {
  return (
    <span className="lesson-word-preview" lang="en">
      {words.slice(0, 4).map((word, index) => (
        <span key={word.id}>
          {index > 0 ? " · " : ""}
          {word.text}
        </span>
      ))}
      …
    </span>
  );
}
