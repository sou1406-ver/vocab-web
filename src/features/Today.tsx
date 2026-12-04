"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleCheck, Flame, Headphones, ListChecks, Pencil, Shuffle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { activeBook } from "../data/catalog";
import { makeListeningQuestions } from "../data/listening";
import { makeMatchQuestions } from "../data/match";
import { quickWritingQuestions } from "../data/passages";
import { useApp } from "../state/provider";
import { dayKey, introducedToday, TIMEZONE } from "../domain/learning";
import { needsLearning } from "../domain/lexicon";
import { shuffleSeeded } from "../domain/random";
import { learningStreak } from "../domain/streak";
import type { Word } from "../domain/types";
import { CultivationCard } from "../components/CultivationCard";
import { Illustration } from "../components/Illustration";
import { Button } from "../components/ui/button";
import { DailyWord } from "./DailyWord";
import { wordOverview } from "./word-overview";
import { Chip, IconTile, KbdHint, SegmentedProgress, WeeklyDelta, type UiTone } from "../shared/ui";
import { twelveWeekActivity, weekComparison } from "./learning-highlights";

const vietnamDate = new Intl.DateTimeFormat("vi-VN", { weekday: "long", timeZone: TIMEZONE });
const vietnamHour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TIMEZONE });
const labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function Today({ doneArt }: { doneArt?: string }) {
  const { data, start, startReview, startExercises, busy, ready, profileKey, clock } = useApp();
  const router = useRouter();
  const [error, setError] = useState("");
  const startButton = useRef<HTMLButtonElement>(null);
  const book = activeBook(data.settings);
  const { catalog } = book;
  const { words, overview } = useMemo(() => {
    const words = [...catalog.words, ...data.customWords];
    return { words, overview: wordOverview(words, data, clock) };
  }, [catalog, data, clock]);
  const { due, extra } = overview.reviews;
  const active = data.session && data.session.phase !== "complete" ? data.session : null;
  const introduced = introducedToday(data, clock);
  const remaining = Math.max(0, data.settings.dailyNew - introduced);
  const lesson =
    catalog.lessons.find((item) =>
      catalog.words.some((word) => word.lesson === item.id && needsLearning(word, data)),
    ) ?? catalog.lessons[0];
  const lessonWords = catalog.words.filter((word) => word.lesson === lesson?.id);
  const nextWords = lessonWords.filter((word) => needsLearning(word, data)).slice(0, 5);
  const done = !active && due.length === 0 && (remaining === 0 || nextWords.length === 0);
  useEffect(() => {
    const startOnEnter = (event: KeyboardEvent) => {
      if (
        event.key !== "Enter" ||
        event.repeat ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.metaKey ||
        event.target !== document.body ||
        document.querySelector('[role="dialog"]') ||
        !startButton.current ||
        startButton.current.disabled
      )
        return;
      event.preventDefault();
      startButton.current.click();
    };
    window.addEventListener("keydown", startOnEnter);
    return () => window.removeEventListener("keydown", startOnEnter);
  }, []);
  const minutes = Math.max(1, Math.ceil(due.length / 3 + remaining * 1.1));
  const weak = words
    .filter((word) => (overview.stats.get(word.id)?.incorrect ?? 0) > 0)
    .sort((a, b) => overview.stats.get(b.id)!.incorrect - overview.stats.get(a.id)!.incorrect);
  const learnableWriting = quickWritingQuestions(book, data.progress, 3);

  const run = async (task: () => Promise<boolean>) => {
    if (active) return router.push("/study");
    setError("");
    try {
      if (await task()) router.push("/study");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Chưa mở được lượt học.");
    }
  };
  const review = (onlyDue: boolean) =>
    run(() => {
      const items = shuffleSeeded(
        [...due.slice(0, 20), ...(onlyDue ? [] : extra.slice(0, 3))],
        `review:${Date.now()}`,
      ).flatMap(({ wordId, skill }) => {
        const word = overview.byItemId.get(wordId);
        return word ? [{ word, skill }] : [];
      });
      return startReview(items, "Ôn từ đến hạn");
    });
  const begin = () => {
    if (active) return router.push("/study");
    if (due.length) return void review(false);
    if (lesson && nextWords.length)
      return void run(() => start(nextWords, "learn", `Bài ${lesson.id} · ${lesson.title}`));
  };
  const practiceWord = (word: Word) => void run(() => start([word], "practice", `Luyện từ · ${word.text}`));
  const learned = catalog.words.filter((word) => overview.stats.get(word.id)?.learned);
  const listening = learned.length ? learned.slice(0, 6) : lessonWords.slice(0, 6);
  const quick = [
    {
      title: "Nghe 5 phút",
      description: "Nghe rồi chọn từ",
      Icon: Headphones,
      tone: "accent",
      available: listening.length > 0,
      action: () =>
        run(() =>
          startExercises(
            (id, snapshot) => makeListeningQuestions(listening, catalog, "listen-choice", id, snapshot.progress),
            "Nghe 5 phút",
          ),
        ),
    },
    {
      title: "Nối từ",
      description: "Ghép từ với nghĩa",
      Icon: Shuffle,
      tone: "due",
      available: Boolean(lesson),
      action: () =>
        run(() =>
          startExercises(
            (id, snapshot) => makeMatchQuestions(catalog, lesson.topicId, snapshot.progress, id),
            `Nối từ · ${lesson.title}`,
          ),
        ),
    },
    {
      title: "Từ hay sai",
      description: `${weak.length} từ từng làm sai`,
      Icon: ListChecks,
      tone: "danger",
      available: weak.length > 0,
      action: () => run(() => start(weak.slice(0, 5), "practice", "Luyện từ hay sai")),
    },
    {
      title: "Đặt câu",
      description: learnableWriting.length ? "Dùng từ đã học" : "Mở sau khi học từ",
      Icon: Pencil,
      tone: "success",
      available: learnableWriting.length > 0,
      action: () => run(() => startExercises(learnableWriting, "Đặt câu với từ đã học")),
    },
  ] satisfies {
    title: string;
    description: string;
    Icon: typeof Headphones;
    tone: UiTone;
    available: boolean;
    action: () => Promise<void>;
  }[];

  const dailyWordDay = dayKey(clock, TIMEZONE);
  const dailyWordKey = `vocab:daily-word:${profileKey}:${book.id}`;
  const studied = new Set(data.events.filter(({ at }) => Number.isFinite(at)).map(({ at }) => dayKey(at, TIMEZONE)));
  const streak = learningStreak(data.events, clock);
  const week = useMemo(
    () => weekComparison(twelveWeekActivity(data.events, dailyWordDay)),
    [data.events, dailyWordDay],
  );
  const hour = Number(vietnamHour.format(clock));
  const greeting = hour < 12 ? "Chào buổi sáng" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";
  const dueWords = due.flatMap(({ wordId, skill }) => {
    const canonical = overview.canonicalId(wordId);
    const word = words.find((word) => word.id === canonical);
    const box =
      overview.skills[wordId]?.[skill]?.box ?? (overview.skills[wordId] ? undefined : data.progress[wordId]?.box);
    return word ? [{ word, box }] : [];
  });
  const currentGoal = Math.min(introduced, data.settings.dailyNew);
  const reviewedToday = new Set(
    data.events
      .filter(({ at, mode }) => mode === "review" && Number.isFinite(at) && dayKey(at, TIMEZONE) === dailyWordDay)
      .map(({ wordId }) => overview.canonicalId(wordId)),
  ).size;

  return (
    <div className="page today-page today-dashboard ui-styled-page">
      <header className="today-heading">
        <div>
          <h1 tabIndex={-1}>Hôm nay</h1>
          <p className="muted">
            <span>
              {vietnamDate.format(clock)}, {Number(dailyWordDay.slice(8))}/{Number(dailyWordDay.slice(5, 7))}
            </span>
            {" · "}
            {lesson && introduced > 0 ? `Bài ${lesson.id} · ${lesson.title}` : greeting}
          </p>
        </div>
        <Chip tone={streak ? "due" : "neutral"}>
          <Flame size={14} aria-hidden="true" />
          <span>
            <span className="today-streak-value">{streak}</span> ngày liên tiếp
          </span>
        </Chip>
      </header>
      <div className="today-columns">
        <section className="today-session ui-anchor" aria-labelledby="hero-title">
          {done ? (
            <div className="today-done">
              {doneArt ? (
                <Illustration src={doneArt} size={72} alt="Minh họa hoàn thành mục tiêu hôm nay" />
              ) : (
                <CircleCheck size={36} aria-hidden="true" />
              )}
              <div>
                <h2 id="hero-title">Xong việc hôm nay</h2>
                <a className="text-link" href="#today-practice">
                  Luyện thêm một lượt
                </a>
              </div>
            </div>
          ) : (
            <>
              <header className="today-session-heading">
                <h2 id="hero-title">Lượt hôm nay</h2>
                {active && (
                  <Chip tone="accent">
                    Đang dở · {active.title} · {active.index}/{active.questions.length} câu
                  </Chip>
                )}
              </header>
              <p className="today-workload">
                {due.length ? (
                  <span className="today-review-count">
                    <strong className="ui-display">{due.length}</strong> <span>từ cần ôn</span>
                  </span>
                ) : (
                  <span className="today-no-review muted">Không có từ cần ôn</span>
                )}
                <span className="muted">
                  <strong
                    className={!due.length && remaining ? "ui-display" : undefined}
                    data-zero={remaining === 0 || undefined}
                  >
                    {remaining}
                  </strong>{" "}
                  <span>từ mới</span>
                </span>
                <span className="muted">
                  <strong aria-hidden="true">~{minutes}</strong> <span className="sr-only">khoảng {minutes} </span>
                  <span>phút</span>
                </span>
              </p>
              <div className="today-meter">
                <div
                  className="sr-only"
                  role="progressbar"
                  aria-label="Mục tiêu từ mới hôm nay"
                  aria-valuenow={currentGoal}
                  aria-valuemax={data.settings.dailyNew}
                  aria-valuemin={0}
                />
                <SegmentedProgress
                  segments={[
                    { label: "Ôn", count: due.length, tone: "due" },
                    { label: "Mới", count: remaining, tone: "accent" },
                    { label: "Xong", count: currentGoal + reviewedToday, tone: "success" },
                  ]}
                />
              </div>
              <div className="today-session-actions">
                <Button
                  type="button"
                  ref={startButton}
                  aria-keyshortcuts="Enter"
                  className="primary today-start min-h-11"
                  disabled={!ready || busy}
                  onClick={begin}
                >
                  {active ? "Tiếp tục học" : "Bắt đầu"} <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Button>
                <span className="today-enter-hint">
                  <KbdHint>Enter</KbdHint>
                </span>
                <button
                  className="text-link"
                  disabled={!!active || !due.length || busy}
                  onClick={() => void review(true)}
                >
                  Chỉ ôn
                </button>
                <Link className="text-link" href="/settings">
                  Điều chỉnh mục tiêu
                </Link>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
        </section>
        <DailyWord
          key={`${dailyWordKey}:${dailyWordDay}`}
          day={dailyWordDay}
          storageKey={dailyWordKey}
          words={words}
          dueIds={due.map(({ wordId }) => overview.canonicalId(wordId))}
          onPractice={practiceWord}
        />
      </div>
      <section id="today-practice" className="today-practice" aria-labelledby="today-practice-title">
        <h2 id="today-practice-title">Luyện nhanh</h2>
        <div className="today-practice-grid">
          {quick.map(({ title, description, Icon: PracticeIcon, tone, available, action }) => (
            <Button
              key={title}
              type="button"
              variant="ghost"
              className="today-practice-action h-auto min-h-11 w-full justify-start rounded-lg px-3 py-3 text-left whitespace-normal focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-100"
              disabled={busy || !available}
              onClick={() => void action()}
            >
              <IconTile tone={tone}>
                <PracticeIcon data-icon="inline-start" aria-hidden="true" />
              </IconTile>
              <span className="today-practice-label">
                <strong>{title}</strong>
                <span className="muted">{description}</span>
              </span>
            </Button>
          ))}
        </div>
      </section>
      <aside className="today-side" aria-label="Nhịp học và cảnh giới">
        <section className="panel today-streak" aria-labelledby="streak-title">
          <div className="section-heading">
            <h2 id="streak-title">Tuần này</h2>
            <span className="muted today-week-total">{week.count} câu đúng</span>
          </div>
          <WeeklyDelta count={week.count} previous={week.previous} />
          <ol className="today-week" aria-label="Tuần này">
            {week.current.map(({ day, count, level, future }, index) => (
              <li key={day} title={future ? undefined : `${count} câu đúng`}>
                <span
                  className="today-week-dot"
                  data-studied={studied.has(day) || undefined}
                  data-level={future ? undefined : level}
                  data-future={future || undefined}
                  aria-hidden="true"
                  data-today={day === dailyWordDay || undefined}
                />
                <span>
                  {labels[index]}
                  <span className="sr-only">
                    {" "}
                    {future ? "chưa tới" : `${count} câu đúng`}
                    {day === dailyWordDay ? ", hôm nay" : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {!streak && <p className="today-week-total muted">Bắt đầu chuỗi hôm nay</p>}
        </section>
        <CultivationCard compact />
      </aside>
      {dueWords.length > 0 && (
        <section className="panel today-word-list" aria-labelledby="today-due-title">
          <div className="section-heading">
            <h2 id="today-due-title">Cần ôn hôm nay</h2>
            <Link className="text-link" href="/library?filter=due">
              Xem tất cả
            </Link>
          </div>
          <ul>
            {dueWords.slice(0, 8).map(({ word, box }) => (
              <li key={word.id}>
                <Link href={`/library?filter=due&word=${encodeURIComponent(word.id)}`}>
                  <strong lang="en">{word.text}</strong>
                  <span className="muted">{word.meaning}</span>
                  <small className="today-review-count">{box === undefined ? "Chưa kiểm tra" : `Hộp ${box}`}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {weak.length > 0 && (
        <section className="panel today-word-list" aria-labelledby="today-weak-title">
          <h2 id="today-weak-title">Từ hay sai</h2>
          <ul>
            {weak.slice(0, 5).map((word) => (
              <li key={word.id}>
                <Link href={`/library?filter=weak&word=${encodeURIComponent(word.id)}`}>
                  <strong lang="en">{word.text}</strong>
                  <span className="muted">{word.meaning}</span>
                  <Chip tone="danger">sai {overview.stats.get(word.id)?.incorrect} lần</Chip>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
