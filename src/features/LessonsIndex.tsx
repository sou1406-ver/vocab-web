"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { activeBook } from "../data/catalog";
import { makeMatchQuestions } from "../data/match";
import { BookSwitch } from "../components/BookSwitch";
import { LessonEntry } from "../components/LessonEntry";
import { SceneArt } from "../components/SceneArt";
import { needsLearning } from "../domain/lexicon";
import { Icon } from "../shared/ui";
import { useApp } from "../state/provider";
import { getLessonOverview, type LessonOverview } from "./lessons-overview";

const lessonNumber = (id: number) => String(id).padStart(2, "0");

const lessonRange = (items: LessonOverview[]) =>
  items.length > 1
    ? `Bài ${items[0].lesson.id}–${items[items.length - 1].lesson.id}`
    : `Bài ${items[0]?.lesson.id ?? ""}`;

export default function LessonsIndex() {
  const { data, busy, clock, startExercises } = useApp();
  const router = useRouter();
  const panel = useRef<HTMLElement>(null);
  const [picked, setPicked] = useState<string>();
  const [showAll, setShowAll] = useState(false);
  const [matchError, setMatchError] = useState("");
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
  const done = overview.filter((item) => item.status === "done").length;
  const nextWords = next
    ? catalog.words.filter((word) => word.lesson === next.lesson.id && needsLearning(word, data)).slice(0, 5)
    : [];
  const topics = catalog.topics.map((topic) => {
    const items = overview.filter((item) => item.lesson.topicId === topic.id);
    return {
      topic,
      items,
      learned: items.reduce((sum, item) => sum + item.learned, 0),
      total: items.reduce((sum, item) => sum + item.total, 0),
    };
  });
  const current =
    topics.find(({ topic }) => topic.id === picked) ??
    topics.find(({ topic }) => topic.id === next?.lesson.topicId) ??
    topics[0];
  const tone = topics.indexOf(current) % 5;

  const pick = (id: string) => {
    setPicked(id);
    setMatchError("");
    // The lesson list can sit below the fold on phones; bring it up without hiding the tiles on desktop.
    requestAnimationFrame(() => {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      panel.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    });
  };
  const practiceMatch = async () => {
    if (data.session && data.session.phase !== "complete") return router.push("/study");
    setMatchError("");
    try {
      if (
        await startExercises(
          (id) => makeMatchQuestions(catalog, current.topic.id, data.progress, id),
          `Nối từ · ${current.topic.title}`,
        )
      )
        router.push("/study");
    } catch (error) {
      setMatchError(error instanceof Error ? error.message : "Chưa mở được bảng nối từ.");
    }
  };

  return (
    <div className="page one-screen lessons-index ui-styled-page">
      <header className="lessons-index-heading">
        <h1 tabIndex={-1}>Bài học</h1>
        <div className="segmented" role="group" aria-label="Cách xem bài học">
          {[
            { all: false, label: "Theo chủ đề" },
            { all: true, label: `Cả ${overview.length} bài` },
          ].map((view) => (
            <button
              key={view.label}
              type="button"
              aria-pressed={showAll === view.all}
              onClick={() => setShowAll(view.all)}
            >
              {view.label}
            </button>
          ))}
        </div>
        <BookSwitch onSwitch={() => setPicked(undefined)} />
      </header>
      {next ? (
        <section className="lessons-resume" aria-labelledby="lessons-resume-title">
          <SceneArt scene={next.lesson.topicId} />
          <div className="lessons-resume-copy">
            <p>Bài {lessonNumber(next.lesson.id)}</p>
            <h2 id="lessons-resume-title" lang="en">
              {next.lesson.title}
            </h2>
            <p>
              {next.lesson.translation} · {next.learned}/{next.total} từ
              {nextWords.length > 0 && ` · khoảng ${Math.ceil(nextWords.length * 1.2)} phút`}
            </p>
            <Link className="button primary" href={`/books/${book.id}/lessons/${next.lesson.id}`}>
              Học tiếp
            </Link>
          </div>
        </section>
      ) : (
        <section className="lessons-resume lessons-complete">
          <SceneArt scene="done" />
          <h2>Đã học xong {done} bài</h2>
        </section>
      )}
      {showAll ? (
        <div className="all-lessons">
          {topics.map(({ topic, items }, index) => (
            <section key={topic.id} data-tone={index % 5} aria-labelledby={`all-${topic.id}`}>
              <h2 id={`all-${topic.id}`}>{topic.title}</h2>
              <ul>
                {items.map(({ lesson, learned, total, status }) => (
                  <li key={lesson.id}>
                    <Link
                      href={`/books/${book.id}/lessons/${lesson.id}`}
                      aria-current={lesson.id === next?.lesson.id ? "step" : undefined}
                    >
                      <span>{lessonNumber(lesson.id)}</span>
                      <strong lang="en">{lesson.title}</strong>
                      {status === "done" ? (
                        <Icon name="check" size={16} />
                      ) : learned > 0 ? (
                        <small>
                          {learned}/{total}
                        </small>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="topic-browser">
          <ul className="topic-tiles" aria-label="Chủ đề">
            {topics.map(({ topic, items, learned, total }, index) => (
              <li key={topic.id}>
                <button
                  type="button"
                  className="topic-tile"
                  data-tone={index % 5}
                  aria-pressed={topic === current.topic}
                  onClick={() => pick(topic.id)}
                >
                  <SceneArt scene={topic.id} />
                  <strong>{topic.title}</strong>
                  <span>
                    {learned}/{total} từ
                  </span>
                  <span className="topic-range">{lessonRange(items)}</span>
                </button>
              </li>
            ))}
          </ul>
          <section className="topic-lessons" data-tone={tone} ref={panel} aria-labelledby="topic-lessons-title">
            <header>
              <h2 id="topic-lessons-title">{current.topic.title}</h2>
              <button type="button" className="button secondary" disabled={busy} onClick={() => void practiceMatch()}>
                Nối từ
              </button>
            </header>
            {matchError && (
              <p role="alert" className="inline-error">
                {matchError}
              </p>
            )}
            <ul className="lessons-entries">
              {current.items.map((item) => (
                <LessonEntry
                  key={item.lesson.id}
                  item={item}
                  bookId={book.id}
                  next={item.lesson.id === next?.lesson.id}
                />
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
