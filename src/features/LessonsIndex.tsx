"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useMemo, useState } from "react";
import { activeBook, books } from "../data/catalog";
import { makeMatchQuestions } from "../data/match";
import type { Topic } from "../domain/types";
import { Icon } from "../shared/ui";
import { useApp } from "../state/provider";
import { getLessonOverview, type LessonOverview, type LessonStatus } from "./lessons-overview";

const filters = [
  ["all", "Tất cả"],
  ["started", "Đang học"],
  ["new", "Chưa học"],
  ["done", "Đã xong"],
] as const;
const lessonNumber = (id: number) => String(id).padStart(2, "0");

const WordDots = memo(function WordDots({ dots, learned, due }: Pick<LessonOverview, "dots" | "learned" | "due">) {
  return (
    <span className="lessons-dots" role="img" aria-label={`${learned}/${dots.length} từ đã học, ${due} từ đến hạn`}>
      {dots.map(({ wordId, state }) => (
        <span className="lessons-dot" data-word-id={wordId} data-state={state} aria-hidden="true" key={wordId} />
      ))}
    </span>
  );
});

function LessonEntry({ item, bookId, next }: { item: LessonOverview; bookId: string; next: boolean }) {
  const { lesson, dots, total, learned, due, status } = item;
  return (
    <li>
      <Link
        className="lessons-entry"
        aria-current={next ? "step" : undefined}
        href={`/books/${bookId}/lessons/${lesson.id}`}
      >
        <span className="lessons-number">{lessonNumber(lesson.id)}</span>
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

function LessonTopic({
  topic,
  items,
  visible,
  bookId,
  nextId,
  filtered,
}: {
  topic: Topic;
  items: LessonOverview[];
  visible: LessonOverview[];
  bookId: string;
  nextId?: number;
  filtered: boolean;
}) {
  const [expanded, setExpanded] = useState<boolean>();
  const open = expanded ?? (filtered || items.some((item) => item.status !== "done"));
  const learned = items.reduce((sum, item) => sum + item.learned, 0);
  const total = items.reduce((sum, item) => sum + item.total, 0);
  const id = `lessons-topic-${topic.id}`;
  return (
    <section className="lessons-topic" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>
        <button
          className="lessons-topic-toggle"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setExpanded(!open)}
        >
          <span className="lessons-topic-name">{topic.title}</span>
          <span className="lessons-topic-count">
            {items.length} bài · {learned}/{total} từ
          </span>
          <span className="progress-track" aria-hidden="true">
            <span style={{ width: `${total ? (learned / total) * 100 : 0}%` }} />
          </span>
          <Icon name="chevron" size={16} />
        </button>
      </h2>
      <ul className="lessons-entries" id={id} hidden={!open}>
        {visible.map((item) => (
          <LessonEntry key={item.lesson.id} item={item} bookId={bookId} next={item.lesson.id === nextId} />
        ))}
      </ul>
    </section>
  );
}

export default function LessonsIndex() {
  const { data, busy, change, clock, startExercises } = useApp();
  const router = useRouter();
  const [topic, setTopic] = useState("all");
  const [filter, setFilter] = useState<LessonStatus | "all">("all");
  const [matchError, setMatchError] = useState("");
  const book = activeBook(data.settings);
  const { catalog } = book;
  const { progress, events, settings } = data;
  const overview = useMemo(
    () => getLessonOverview(catalog, progress, events, settings.timezone, clock),
    [catalog, progress, events, settings.timezone, clock],
  );
  const next =
    overview.find((item) => item.learned > 0 && item.status !== "done") ??
    overview.find((item) => item.total > 0 && item.status !== "done");
  const learned = overview.reduce((sum, item) => sum + item.learned, 0);
  const done = overview.filter((item) => item.status === "done").length;
  const topics = catalog.topics.filter((item) => topic === "all" || item.id === topic);
  const groups = topics
    .map((topic) => {
      const items = overview.filter((item) => item.lesson.topicId === topic.id);
      return { topic, items, visible: filter === "all" ? items : items.filter((item) => item.status === filter) };
    })
    .filter((group) => group.visible.length > 0);

  const practiceMatch = async (topicId: string) => {
    if (data.session && data.session.phase !== "complete") return router.push("/study");
    setMatchError("");
    try {
      if (
        await startExercises(
          (id) => makeMatchQuestions(catalog, topicId, data.progress, id),
          `Nối từ · ${catalog.topics.find((item) => item.id === topicId)?.title ?? topicId}`,
        )
      )
        router.push("/study");
    } catch (error) {
      setMatchError(error instanceof Error ? error.message : "Chưa mở được bảng nối từ.");
    }
  };

  return (
    <div className="page lessons-index">
      <header className="lessons-index-heading">
        <h1 tabIndex={-1}>Bài học</h1>
        <p>
          {learned}/{catalog.words.length} từ đã học · {done}/{catalog.lessons.length} bài xong
        </p>
      </header>
      {next && (
        <section className="lessons-resume" aria-labelledby="lessons-resume-title">
          <div>
            <h2 id="lessons-resume-title">
              Bài {lessonNumber(next.lesson.id)} · <span lang="en">{next.lesson.title}</span> —{" "}
              {next.lesson.translation}
            </h2>
            <WordDots dots={next.dots} learned={next.learned} due={next.due} />
          </div>
          <Link className="button primary" href={`/books/${book.id}/lessons/${next.lesson.id}`}>
            Học tiếp
          </Link>
        </section>
      )}
      <div className="lessons-filters">
        {books.length > 1 && (
          <label className="lessons-select">
            <span>Bộ sách</span>
            <select
              value={book.id}
              disabled={busy}
              onChange={(event) => {
                const bookId = event.target.value;
                setTopic("all");
                void change((current) => ({ ...current, settings: { ...current.settings, bookId } }));
              }}
            >
              {books.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={14} />
          </label>
        )}
        <label className="lessons-select">
          <span>Chủ đề</span>
          <select value={topic} onChange={(event) => setTopic(event.target.value)}>
            <option value="all">Tất cả chủ đề</option>
            {catalog.topics.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <Icon name="chevron" size={14} />
        </label>
        <div className="lessons-quick-filters" role="group" aria-label="Trạng thái bài học">
          {filters.map(([value, label]) => (
            <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="lessons-topics">
        {groups.map((group) => (
          <LessonTopic
            key={`${book.id}:${group.topic.id}`}
            {...group}
            bookId={book.id}
            nextId={next?.lesson.id}
            filtered={filter !== "all" || topic !== "all"}
          />
        ))}
        {!groups.length && (
          <p className="lessons-empty" role="status">
            Không có bài phù hợp với bộ lọc.
          </p>
        )}
      </div>
      <section className="topic-match-section" aria-label="Nối từ theo chủ đề">
        <div className="section-heading">
          <h2>Luyện theo chủ đề</h2>
          <span className="muted">6 cặp · Luyện thêm không tăng bậc ôn</span>
        </div>
        <div className="topic-match-grid">
          {topics.map((item) => (
            <div className="panel topic-match-card" key={item.id}>
              <h3>{item.title}</h3>
              <button
                className="button secondary"
                aria-label={`Nối từ: ${item.title}`}
                disabled={busy}
                onClick={() => void practiceMatch(item.id)}
              >
                Nối từ <Icon name="arrow" size={16} />
              </button>
            </div>
          ))}
        </div>
        {matchError && (
          <p className="inline-error" role="alert">
            {matchError}
          </p>
        )}
      </section>
    </div>
  );
}
