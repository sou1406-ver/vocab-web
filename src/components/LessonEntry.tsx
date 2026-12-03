import Link from "next/link";
import type { LessonOverview } from "../features/lessons-overview";
import { Icon } from "../shared/ui";
import { WordDots } from "./WordDots";

export function LessonEntry({ item, bookId, next }: { item: LessonOverview; bookId: string; next: boolean }) {
  const { lesson, dots, total, learned, due, status } = item;
  return (
    <li>
      <Link
        className="lessons-entry"
        data-status={status}
        aria-current={next ? "step" : undefined}
        href={`/books/${bookId}/lessons/${lesson.id}`}
      >
        <span className="lessons-number">{String(lesson.id).padStart(2, "0")}</span>
        <span className="lessons-entry-title">
          <strong lang="en">{lesson.title}</strong>
          <span>{lesson.translation}</span>
        </span>
        <WordDots dots={dots} learned={learned} due={due} />
        <span className="lessons-entry-status" data-due={due > 0 || undefined}>
          {due > 0 ? (
            `${due} từ đến hạn`
          ) : status === "done" ? (
            <>
              <Icon name="check" size={16} /> Xong
            </>
          ) : (
            `${total} từ`
          )}
        </span>
      </Link>
    </li>
  );
}
