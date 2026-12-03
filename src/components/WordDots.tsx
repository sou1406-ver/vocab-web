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

export function WordPreview({ words, mobileWords = 2 }: { words: LessonOverview["words"]; mobileWords?: 2 | 4 }) {
  return (
    <span className={`lesson-word-preview${mobileWords === 4 ? " preview-four" : ""}`} lang="en">
      {words.slice(0, 4).map((word, index) => (
        <span key={word.id} className={index >= 2 ? "preview-extra" : undefined}>
          {index > 0 ? " · " : ""}
          {word.text}
        </span>
      ))}
      …
    </span>
  );
}
