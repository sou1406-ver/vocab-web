"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { activeBook, books } from "../data/catalog";
import { makeMatchQuestions } from "../data/match";
import { LessonEntry } from "../components/LessonEntry";
import { SceneArt } from "../components/SceneArt";
import { needsLearning } from "../domain/lexicon";
import { Icon } from "../shared/ui";
import { useApp } from "../state/provider";
import { getLessonOverview } from "./lessons-overview";

const lessonNumber = (id: number) => String(id).padStart(2, "0");

export default function LessonsIndex() {
  const { data, busy, change, clock, startExercises } = useApp();
  const router = useRouter();
  const panel = useRef<HTMLElement>(null);
  const [picked, setPicked] = useState<string>();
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
    <div className="page lessons-index ui-styled-page">
      <header className="lessons-index-heading">
        <h1 tabIndex={-1}>Bài học</h1>
        {books.length > 1 && (
          <label className="lessons-select">
            <span>Bộ sách</span>
            <select
              value={book.id}
              disabled={busy}
              onChange={(event) => {
                const bookId = event.target.value;
                setPicked(undefined);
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
      <ul className="topic-tiles" aria-label="Chủ đề">
        {topics.map(({ topic, learned, total }, index) => (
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
            <LessonEntry key={item.lesson.id} item={item} bookId={book.id} next={item.lesson.id === next?.lesson.id} />
          ))}
        </ul>
      </section>
    </div>
  );
}
