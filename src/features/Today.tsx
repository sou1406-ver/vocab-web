"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleCheck, Flame, Headphones, ListChecks, Pencil, Shuffle } from "@/shared/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { activeBook } from "../data/catalog";
import { makeListeningQuestions } from "../data/listening";
import { makeMatchQuestions } from "../data/match";
import { quickWritingQuestions } from "../data/passages";
import { useApp } from "../state/provider";
import { dayKey, introducedToday, TIMEZONE } from "../domain/learning";
import { firstLearnSense } from "../domain/learn-flow";
import { todayAction, todayLearnPlan, todayReviewLimit } from "../domain/today-session";
import { learningStreak } from "../domain/streak";
import type { Word } from "../domain/types";
import { CultivationCard } from "../components/CultivationCard";
import { LessonEntry } from "../components/LessonEntry";
import { Button } from "../components/ui/button";
import { DailyWord } from "./DailyWord";
import { wordOverview } from "./word-overview";
import { Chip, Icon, IconTile, KbdHint, SegmentedProgress, type UiTone } from "../shared/ui";
import { progressTotals, twelveWeekActivity, weekComparison } from "./learning-highlights";
import { getLessonOverview } from "./lessons-overview";

const vietnamDate = new Intl.DateTimeFormat("vi-VN", { weekday: "long", timeZone: TIMEZONE });
const vietnamHour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TIMEZONE });
const labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function Today() {
  const {
    data,
    start,
    startTodayLearn,
    startReview,
    startExercises,
    busy,
    ready,
    profileKey,
    clock,
    error: storeError,
  } = useApp();
  const router = useRouter();
  const [error, setError] = useState("");
  const startButton = useRef<HTMLButtonElement>(null);
  const book = activeBook(data.settings);
  const { catalog } = book;
  const { words, overview } = useMemo(() => {
    const words = [...catalog.words, ...data.customWords];
    return { words, overview: wordOverview(words, data, clock) };
  }, [catalog, data, clock]);
  const { due } = overview.reviews;
  const active = data.session && data.session.phase !== "complete" ? data.session : null;
  const introduced = introducedToday(data, clock);
  const remaining = Math.max(0, data.settings.dailyNew - introduced);
  const lesson =
    catalog.lessons.find((item) =>
      catalog.words.some((word) => word.lesson === item.id && !data.progress[firstLearnSense(word).id]?.tested),
    ) ?? catalog.lessons[0];
  const lessonWords = catalog.words.filter((word) => word.lesson === lesson?.id);
  const { newWords: nextWords } = useMemo(
    () => todayLearnPlan(catalog.words, due, data, clock, words),
    [catalog, due, data, clock, words],
  );
  const action = todayAction(nextWords.length, due.length);
  const hasChoice = !active && Boolean(nextWords.length && due.length);
  const learnLabel = `Học từ mới (${nextWords.length})`;
  const reviewLabel = `Ôn trước (${due.length})`;
  const done = !active && (action === null || (!due.length && remaining === 0));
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
  const minutes = Math.max(
    1,
    Math.ceil(action === "review" ? Math.min(due.length, todayReviewLimit) / 3 : nextWords.length * 1.1),
  );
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
  const review = () =>
    run(() => {
      const items = due.slice(0, todayReviewLimit).flatMap(({ wordId, skill }) => {
        const word = overview.byItemId.get(wordId);
        return word ? [{ word, skill }] : [];
      });
      return startReview(items, "Ôn từ đến hạn", true);
    });
  const learn = () => void run(startTodayLearn);
  const begin = () => {
    if (active) return router.push("/study");
    if (action === "review") return void review();
    if (action === "learn") learn();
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
  const { studied, answeredToday, answeredInSession, reviewedToday } = useMemo(() => {
    const studied = new Set<string>();
    const reviewed = new Set<string>();
    let answeredToday = 0;
    let answeredInSession = 0;
    for (const event of data.events) {
      if (event.sessionId === active?.id) answeredInSession++;
      if (!Number.isFinite(event.at)) continue;
      const day = dayKey(event.at, TIMEZONE);
      studied.add(day);
      if (day !== dailyWordDay) continue;
      answeredToday++;
      if (event.mode === "review") reviewed.add(overview.canonicalId(event.wordId));
    }
    return { studied, answeredToday, answeredInSession, reviewedToday: reviewed.size };
  }, [active?.id, dailyWordDay, data.events, overview]);
  const streak = learningStreak(data.events, clock);
  const studiedToday = studied.has(dailyWordDay);
  const week = useMemo(
    () => weekComparison(twelveWeekActivity(data.events, dailyWordDay)),
    [data.events, dailyWordDay],
  );
  const delta = week.previous ? Math.round((100 * (week.count - week.previous)) / week.previous) : null;
  const hour = Number(vietnamHour.format(clock));
  const greeting = hour < 12 ? "Chào buổi sáng" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";
  const stable = useMemo(
    () => progressTotals(catalog.words, data.progress, overview.skills).stable,
    [catalog.words, data.progress, overview.skills],
  );
  const upcoming = useMemo(() => {
    const first = Math.max(
      0,
      catalog.lessons.findIndex(({ id }) => id === lesson?.id),
    );
    return getLessonOverview(catalog, data.progress, data.events, data.settings.timezone, clock).slice(
      first,
      first + 3,
    );
  }, [catalog, clock, data.events, data.progress, data.settings.timezone, lesson?.id]);

  const roundTotal = Math.max(1, active?.questions.length ?? data.settings.dailyNew, active ? 0 : answeredToday);
  const roundDone = Math.min(roundTotal, active ? answeredInSession : answeredToday);
  const left = roundTotal - roundDone;
  const headline = done
    ? "Xong việc hôm nay"
    : active
      ? left
        ? `Còn ${left} câu nữa`
        : "Sẵn sàng xem kết quả"
      : "Thêm một bước tiến";

  return (
    <div className="page today-page today-dashboard ui-styled-page">
      <header className="today-heading">
        <h1 tabIndex={-1}>Hôm nay, học một chút</h1>
        <p className="muted">
          <span>
            {vietnamDate.format(clock)}, {Number(dailyWordDay.slice(8))}/{Number(dailyWordDay.slice(5, 7))}
          </span>
          {" · "}
          {greeting}
        </p>
      </header>

      <section className="today-session" aria-labelledby="hero-title">
        <span className="today-hero-rings" aria-hidden="true" />
        <div className="today-session-copy">
          <p className="today-session-label">
            {done ? <CircleCheck size={16} aria-hidden="true" /> : <Icon name="book" size={16} />}
            Lượt hôm nay
          </p>
          <h2 id="hero-title">{headline}</h2>
          <p className="today-workload">
            <span>{remaining ? `${remaining} từ mới trong mục tiêu` : "Đã đạt mục tiêu từ mới"}</span>
            {due.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="today-review-count">{due.length} cần ôn</span>
              </>
            )}
            {!done && (
              <>
                <span aria-hidden="true">·</span>
                <span>khoảng {minutes} phút</span>
              </>
            )}
          </p>
          <div className="today-meter">
            <SegmentedProgress
              segments={[
                { label: "Ôn", count: due.length, tone: "due" },
                { label: "Mới", count: remaining, tone: "accent" },
                { label: "Xong", count: Math.min(introduced, data.settings.dailyNew) + reviewedToday, tone: "success" },
              ]}
            />
          </div>
          <div className="today-session-actions">
            {done ? (
              <>
                <a className="button primary today-start" href="#today-practice">
                  Luyện thêm một lượt <ArrowRight size={16} aria-hidden="true" />
                </a>
                {nextWords.length > 0 && (
                  <button type="button" className="text-link" disabled={!ready || busy} onClick={learn}>
                    {learnLabel}
                  </button>
                )}
              </>
            ) : (
              <>
                <Button
                  type="button"
                  ref={startButton}
                  aria-keyshortcuts="Enter"
                  className="primary today-start min-h-12 text-[15px]"
                  disabled={!ready || busy}
                  onClick={begin}
                >
                  {active ? "Tiếp tục học" : action === "review" ? reviewLabel : hasChoice ? learnLabel : "Bắt đầu"}{" "}
                  <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Button>
                <span className="today-enter-hint">
                  <KbdHint>Enter</KbdHint>
                </span>
                {hasChoice && (
                  <button
                    className="text-link"
                    type="button"
                    disabled={!ready || busy}
                    onClick={action === "review" ? learn : () => void review()}
                  >
                    {action === "review" ? learnLabel : reviewLabel}
                  </button>
                )}
              </>
            )}
          </div>
          <p className="today-footnote muted">
            {active && (
              <>
                <span>{active.title}</span>
                {" · "}
              </>
            )}
            Một lượt ngắn · Lưu sau mỗi câu
          </p>
          {(error || storeError) && (
            <p role="alert" className="inline-error">
              {error || storeError}
            </p>
          )}
        </div>
        <div className="today-question-goal">
          <div
            className="today-question-ring"
            role="progressbar"
            aria-label={active ? "Số câu đã làm trong lượt" : "Số câu đã làm hôm nay"}
            aria-valuenow={roundDone}
            aria-valuemin={0}
            aria-valuemax={roundTotal}
            aria-valuetext={`${roundDone}/${roundTotal} câu đã làm`}
          >
            <svg viewBox="0 0 148 148" aria-hidden="true">
              <circle cx="74" cy="74" r="68" />
              <circle
                cx="74"
                cy="74"
                r="68"
                pathLength="100"
                strokeDasharray={`${(100 * roundDone) / roundTotal} 100`}
                transform="rotate(-90 74 74)"
              />
            </svg>
            <span aria-hidden="true">
              <b>
                {roundDone}
                <small>/{roundTotal}</small>
              </b>
              <span className="muted">câu đã làm</span>
            </span>
          </div>
          <Link className="text-link" href="/settings">
            Điều chỉnh mục tiêu
          </Link>
        </div>
      </section>

      <aside className="today-side" aria-label="Cảnh giới và chuỗi ngày">
        <CultivationCard stableCount={stable} />
        <section className="panel today-streak" aria-labelledby="streak-title">
          <div className="today-streak-heading">
            <IconTile tone="due">
              <Flame size={19} aria-hidden="true" />
            </IconTile>
            <h2 id="streak-title">Chuỗi ngày</h2>
            {delta !== null && (
              <Chip tone={delta > 0 ? "success" : "neutral"}>
                {delta === 0 ? "0%" : `${delta > 0 ? "↑" : "↓"} ${Math.abs(delta)}%`} tuần này
              </Chip>
            )}
          </div>
          <p className="today-streak-total">
            <strong className="today-streak-value">{streak}</strong> ngày liên tiếp
          </p>
          <ol className="today-week" aria-label="Chuỗi học tuần này">
            {week.current.map(({ day, future }, index) => (
              <li key={day}>
                <span
                  className="today-week-dot"
                  data-studied={studied.has(day) || undefined}
                  data-future={future || undefined}
                  data-today={day === dailyWordDay || undefined}
                  aria-hidden="true"
                />
                <span>
                  {labels[index]}
                  <span className="sr-only">
                    {" "}
                    {future ? "chưa tới" : studied.has(day) ? "đã học" : "chưa học"}
                    {day === dailyWordDay ? ", hôm nay" : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <p className="today-week-note muted">
            {studiedToday ? "Đã giữ nhịp hôm nay" : streak ? "Học xong hôm nay để giữ chuỗi" : "Bắt đầu chuỗi hôm nay"}
          </p>
        </section>
      </aside>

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

      <DailyWord
        key={`${dailyWordKey}:${dailyWordDay}`}
        day={dailyWordDay}
        storageKey={dailyWordKey}
        words={words}
        dueIds={due.map(({ wordId }) => overview.canonicalId(wordId))}
        onPractice={practiceWord}
      />

      {upcoming.length > 0 && (
        <section className="panel today-journey" aria-labelledby="today-journey-title">
          <div className="section-heading">
            <h2 id="today-journey-title">Tiếp tục hành trình</h2>
            <Link className="text-link" href="/lessons">
              Tất cả bài học <Icon name="arrow" size={16} />
            </Link>
          </div>
          <ul className="lessons-entries">
            {upcoming.map((item, index) => (
              <LessonEntry key={item.lesson.id} item={item} bookId={book.id} next={index === 0} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
