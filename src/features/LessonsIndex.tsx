"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Ellipsis } from "lucide-react";
import { useMemo, useState } from "react";
import { activeBook, books } from "../data/catalog";
import { makeMatchQuestions } from "../data/match";
import { Illustration } from "../components/Illustration";
import { LessonEntry } from "../components/LessonEntry";
import { WordDots } from "../components/WordDots";
import { Button } from "../components/ui/button";
import { needsLearning } from "../domain/lexicon";
import type { Topic } from "../domain/types";
import { Icon, IconTile, ProgressLegend, SegmentedProgress } from "../shared/ui";
import { useApp } from "../state/provider";
import { getLessonOverview, type LessonOverview, type LessonStatus } from "./lessons-overview";

const filters = [
  ["all", "Tất cả"],
  ["started", "Đang học"],
  ["new", "Chưa học"],
  ["done", "Đã xong"],
] as const;
const lessonNumber = (id: number) => String(id).padStart(2, "0");
const topicLegend = [
  { label: "Ôn", count: 0, tone: "due" },
  { label: "Mới", count: 0, tone: "neutral" },
  { label: "Xong", count: 0, tone: "success" },
] as const;

function LessonTopic({
  topic,
  items,
  visible,
  bookId,
  nextId,
  filtered,
  defaultOpen,
  currentTopic,
  art,
  busy,
  onMatch,
  matchError,
}: {
  topic: Topic;
  items: LessonOverview[];
  visible: LessonOverview[];
  bookId: string;
  nextId?: number;
  filtered: boolean;
  defaultOpen: boolean;
  currentTopic: boolean;
  art?: string;
  busy: boolean;
  onMatch: () => void;
  matchError?: string;
}) {
  const [expanded, setExpanded] = useState<boolean>();
  const open = expanded ?? (filtered || defaultOpen);
  const review = items.find((item) => item.due > 0) ?? items.find((item) => item.status !== "new");
  const reviewHref = review && `/books/${bookId}/lessons/${review.lesson.id}`;
  const learned = items.reduce((sum, item) => sum + item.learned, 0);
  const total = items.reduce((sum, item) => sum + item.total, 0);
  const dots = items.flatMap((item) => item.dots);
  const due = dots.filter((dot) => dot.state === "due").length;
  const finished = dots.filter((dot) => dot.state === "learned").length;
  const id = `lessons-topic-${topic.id}`;
  return (
    <section className="lessons-topic" aria-labelledby={`${id}-title`}>
      <div className="lessons-topic-heading">
        <h2 id={`${id}-title`}>
          <button
            className="lessons-topic-toggle"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setExpanded(!open)}
          >
            <span className="lessons-topic-identity">
              <IconTile tone={currentTopic ? "accent" : "neutral"}>
                {art ? <Illustration src={art} size={32} alt="" /> : <Icon name="book" size={18} />}
              </IconTile>
              <span>
                <span className="lessons-topic-name">{topic.title}</span>
                <span className="lessons-topic-english" lang="en">
                  {topic.english}
                </span>
              </span>
            </span>
            <span className="lessons-topic-meter">
              <span className="lessons-topic-count">
                {learned}/{total} từ
              </span>
              <SegmentedProgress
                legend={false}
                segments={[
                  { label: "Ôn", count: due, tone: "due" },
                  { label: "Mới", count: total - due - finished, tone: "neutral" },
                  { label: "Xong", count: finished, tone: "success" },
                ]}
              />
            </span>
            <Icon name="chevron" size={16} />
          </button>
        </h2>
        <div className="lessons-topic-actions">
          {currentTopic && reviewHref && (
            <Link className="text-link lessons-topic-review" href={reviewHref} aria-label={`Ôn lại ${topic.title}`}>
              Ôn lại
            </Link>
          )}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button variant="ghost" size="icon" className="size-11" aria-label={`Thao tác chủ đề: ${topic.title}`}>
                <Ellipsis data-icon="inline-start" aria-hidden="true" />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="lessons-topic-menu z-50" align="end" sideOffset={4}>
                <DropdownMenu.Group>
                  {reviewHref ? (
                    <DropdownMenu.Item asChild>
                      <Link href={reviewHref}>Ôn lại</Link>
                    </DropdownMenu.Item>
                  ) : (
                    <DropdownMenu.Item disabled>Ôn lại</DropdownMenu.Item>
                  )}
                  <DropdownMenu.Item onSelect={onMatch} disabled={busy}>
                    Nối từ
                  </DropdownMenu.Item>
                </DropdownMenu.Group>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
      {matchError && (
        <p role="alert" className="inline-error">
          {matchError}
        </p>
      )}
      <ul className="lessons-entries" id={id} hidden={!open}>
        {visible.map((item) => (
          <LessonEntry key={item.lesson.id} item={item} bookId={bookId} next={item.lesson.id === nextId} />
        ))}
      </ul>
    </section>
  );
}

export default function LessonsIndex({ art, doneArt }: { art: Record<string, string | null>; doneArt?: string }) {
  const { data, busy, change, clock, startExercises } = useApp();
  const router = useRouter();
  const [topic, setTopic] = useState("all");
  const [filter, setFilter] = useState<LessonStatus | "all">("all");
  const [matchError, setMatchError] = useState<{ topicId: string; message: string }>();
  const book = activeBook(data.settings);
  const { catalog } = book;
  const { progress, events, settings } = data;
  const overview = useMemo(
    () => getLessonOverview(catalog, progress, events, settings.timezone, clock),
    [catalog, progress, events, settings.timezone, clock],
  );
  const next =
    overview.find((item) => item.status === "started") ??
    overview.find((item) => item.total > 0 && item.status !== "done");
  const learned = overview.reduce((sum, item) => sum + item.learned, 0);
  const done = overview.filter((item) => item.status === "done").length;
  const due = overview.reduce((sum, item) => sum + item.due, 0);
  const nextWords = next
    ? catalog.words.filter((word) => word.lesson === next.lesson.id && needsLearning(word, data)).slice(0, 5)
    : [];
  const nextTopic = next && catalog.topics.find((item) => item.id === next.lesson.topicId);
  const upcomingTopic =
    nextTopic &&
    catalog.topics
      .slice(catalog.topics.indexOf(nextTopic) + 1)
      .find((item) => overview.some(({ lesson, status }) => lesson.topicId === item.id && status !== "done"));
  const topics = catalog.topics.filter((item) => topic === "all" || item.id === topic);
  const groups = topics
    .map((topic) => {
      const items = overview.filter((item) => item.lesson.topicId === topic.id);
      return { topic, items, visible: filter === "all" ? items : items.filter((item) => item.status === filter) };
    })
    .filter((group) => group.visible.length > 0);

  const practiceMatch = async (topicId: string) => {
    if (data.session && data.session.phase !== "complete") return router.push("/study");
    setMatchError(undefined);
    try {
      if (
        await startExercises(
          (id) => makeMatchQuestions(catalog, topicId, data.progress, id),
          `Nối từ · ${catalog.topics.find((item) => item.id === topicId)?.title ?? topicId}`,
        )
      )
        router.push("/study");
    } catch (error) {
      setMatchError({ topicId, message: error instanceof Error ? error.message : "Chưa mở được bảng nối từ." });
    }
  };

  return (
    <div className="page lessons-index ui-styled-page">
      <header className="lessons-index-heading">
        <h1 tabIndex={-1}>Bài học</h1>
        <dl className="lessons-stats">
          <div>
            <dt>từ đã học</dt>
            <dd className="ui-display">{learned}</dd>
          </div>
          <div>
            <dt>bài xong</dt>
            <dd>{done}</dd>
          </div>
          <div>
            <dt>từ đến hạn hôm nay</dt>
            <dd>{due}</dd>
          </div>
        </dl>
      </header>
      {next && (
        <section className="lessons-resume ui-emphasis ui-anchor" aria-labelledby="lessons-resume-title">
          {nextTopic && (
            <Illustration
              src={art[nextTopic.id] ?? undefined}
              size={88}
              alt={`Minh họa chủ đề ${nextTopic.title}`}
              eager
            />
          )}
          <div className="lessons-resume-copy">
            <p>Bài {lessonNumber(next.lesson.id)}</p>
            <h2 id="lessons-resume-title" lang="en">
              {next.lesson.title}
            </h2>
            <p>{next.lesson.translation}</p>
            <p className="lessons-resume-meta">
              {next.learned}/{next.total} từ · {next.due} từ đến hạn
              {nextWords.length > 0 && ` · khoảng ${Math.ceil(nextWords.length * 1.2)} phút`}
            </p>
            <WordDots dots={next.dots} learned={next.learned} due={next.due} />
            {nextWords.length > 0 && (
              <p className="lessons-next-words">
                Tiếp theo:{" "}
                <span lang="en">
                  {nextWords
                    .slice(0, 3)
                    .map((word) => word.text.toLowerCase())
                    .join(", ")}
                </span>
              </p>
            )}
          </div>
          <Link className="button primary" href={`/books/${book.id}/lessons/${next.lesson.id}`}>
            Học tiếp
          </Link>
        </section>
      )}
      {!next && done === overview.length && doneArt && (
        <section className="lessons-resume lessons-complete ui-emphasis ui-anchor">
          <Illustration src={doneArt} size={88} alt="Minh họa hoàn thành toàn bộ bài học" />
          <h2>Đã học xong {done} bài</h2>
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
        {groups.length > 0 && (
          <p className="lessons-topic-legend">
            <ProgressLegend segments={topicLegend} counts={false} />
          </p>
        )}
        {groups.map((group) => (
          <LessonTopic
            key={`${book.id}:${group.topic.id}`}
            {...group}
            bookId={book.id}
            nextId={next?.lesson.id}
            filtered={filter !== "all" || topic !== "all"}
            defaultOpen={group.topic.id === nextTopic?.id || group.topic.id === upcomingTopic?.id}
            currentTopic={next?.status === "started" && group.topic.id === nextTopic?.id}
            art={art[group.topic.id] ?? undefined}
            busy={busy}
            onMatch={() => void practiceMatch(group.topic.id)}
            matchError={matchError?.topicId === group.topic.id ? matchError.message : undefined}
          />
        ))}
        {!groups.length && (
          <p className="lessons-empty" role="status">
            Không có bài phù hợp với bộ lọc.
          </p>
        )}
      </div>
    </div>
  );
}
