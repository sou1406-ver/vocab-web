"use client";

import { useOpenLesson } from "../state/use-open-lesson";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "@/shared/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { activeBook } from "../data/catalog";
import { useApp } from "../state/provider";
import { dayKey, introducedToday, TIMEZONE } from "../domain/learning";
import { DAILY_SIZE, dailyCount, hasDaily } from "../domain/daily";
import { todayLearnPlan, todayReviewLimit } from "../domain/today-session";
import { storyFor } from "../data/stories";
import { storyDays } from "../domain/story";
import { learningStreak } from "../domain/streak";
import { BookSwitch } from "../components/BookSwitch";
import { CultivationCard } from "../components/CultivationCard";
import { SceneArt } from "../components/SceneArt";
import { Picture } from "../components/WordPicture";
import { WordTiles } from "../components/WordTiles";
import { StreakFire } from "../components/StreakFire";
import { Button } from "../components/ui/button";
import { wordOverview } from "./word-overview";
import { Icon } from "../shared/ui";
import { twelveWeekActivity, weekComparison } from "./learning-highlights";

const vietnamDate = new Intl.DateTimeFormat("vi-VN", { weekday: "long", timeZone: TIMEZONE });
const vietnamHour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TIMEZONE });
const labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function Today() {
  const { data, startTodayLearn, startReview, busy, ready, clock, error: storeError } = useApp();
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
  const { lesson: active, goOn } = useOpenLesson();
  const remaining = Math.max(0, data.settings.dailyNew - introducedToday(data, clock));
  const nextWords = useMemo(
    () => todayLearnPlan(catalog.words, due, data, clock, words).newWords.slice(0, 5),
    [catalog, due, data, clock, words],
  );
  const activeWords = useMemo(() => {
    const ids = new Set(active?.questions.map(({ wordId }) => wordId));
    return [...ids].slice(0, 5).flatMap((id) => overview.byItemId.get(id) ?? []);
  }, [active, overview]);
  const lesson = catalog.lessons.find(({ id }) => id === nextWords[0]?.lesson);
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
  const run = async (task: () => Promise<boolean>) => {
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
  const begin = () => {
    if (active) return void goOn();
    void run(startTodayLearn);
  };

  const today = dayKey(clock, TIMEZONE);
  const studied = useMemo(
    () => new Set(data.events.filter(({ at }) => Number.isFinite(at)).map(({ at }) => dayKey(at, TIMEZONE))),
    [data.events],
  );
  const streak = learningStreak(data.events, clock);
  const daily = hasDaily(book.id);
  const story = storyFor(today);
  const storyDone = storyDays(data.events).has(today);
  const week = useMemo(() => weekComparison(twelveWeekActivity(data.events, today)), [data.events, today]);
  const hour = Number(vietnamHour.format(clock));
  const greeting = hour < 12 ? "Chào buổi sáng" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";
  return (
    <div className="page today-page today-dashboard ui-styled-page">
      <header className="today-heading">
        <h1 tabIndex={-1}>{daily ? "Hôm nay bạn muốn học kiểu nào?" : "Hôm nay, học một chút"}</h1>
        <p className="muted">
          <span>
            {vietnamDate.format(clock)}, {Number(today.slice(8))}/{Number(today.slice(5, 7))}
          </span>
          {" · "}
          {greeting}
        </p>
        <BookSwitch />
      </header>

      <div className="today-ways">
        <section className="today-way" aria-labelledby="way-lesson">
          <header>
            <div>
              <h2 id="way-lesson">Học theo bài</h2>
              <p className="today-workload">
                {active
                  ? `Đang học dở: ${active.title}`
                  : lesson
                    ? `Bài ${lesson.id} · ${lesson.title}`
                    : "Đã học hết từ trong sách"}
              </p>
            </div>
            <SceneArt scene={lesson?.topicId ?? "empty"} />
          </header>
          <WordTiles words={active ? activeWords : nextWords} />
          <p className="today-goal muted">
            {active
              ? "Bấm để học tiếp đúng chỗ vừa dừng."
              : lesson &&
                `Khoảng ${Math.ceil(nextWords.length * 1.6)} phút. ${remaining ? `Hôm nay còn ${remaining} từ mới.` : "Đã đủ từ mới hôm nay."}`}
          </p>
          <Button
            type="button"
            ref={startButton}
            aria-keyshortcuts="Enter"
            className="primary today-start"
            disabled={!ready || busy || (!active && !nextWords.length)}
            onClick={begin}
          >
            {active ? "Tiếp tục học" : `Học ${nextWords.length} từ mới`}{" "}
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </section>
        {daily && (
          <section className="today-way" aria-labelledby="way-daily">
            <header>
              <div>
                <h2 id="way-daily">Thử thách ngày</h2>
                <p>Đọc đoạn “{story.title}”</p>
              </div>
              <SceneArt scene={story.scene} />
            </header>
            <WordTiles words={story.words.map(({ word }) => word)} />
            <p className="muted">Khoảng 4 phút. Ngày nào lỡ thì làm bù trong lịch.</p>
            <div className="today-way-actions">
              <Link className="button secondary" href={storyDone ? "/daily" : `/daily/story/${today}`}>
                {storyDone ? "Xong hôm nay, xem lịch" : "Làm thử thách"}
              </Link>
              {!storyDone && (
                <Link className="text-link" href="/daily">
                  Xem lịch
                </Link>
              )}
            </div>
          </section>
        )}
      </div>
      {(error || storeError) && (
        <p role="alert" className="inline-error">
          {error || storeError}
        </p>
      )}
      <div className="today-small">
        <button type="button" disabled={!ready || busy || !due.length} onClick={() => void review()}>
          <Picture name="repeat-button" size={32} />
          <strong>Ôn từ đến hạn</strong>
          <span>{due.length ? `${due.length} từ cần ôn` : "Chưa có từ nào đến hạn"}</span>
        </button>
        {daily &&
          (["part-5", "dictation"] as const).map((kind) => {
            const count = Math.min(DAILY_SIZE, dailyCount(data.events, today, kind));
            return (
              <Link key={kind} href={`/daily/${kind}`}>
                <Picture name={kind === "part-5" ? "memo" : "headphone"} size={32} />
                <strong>{kind === "part-5" ? "Part 5 mỗi ngày" : "Nghe chép"}</strong>
                <span>{count === DAILY_SIZE ? "Xong hôm nay" : `${count}/${DAILY_SIZE} câu`}</span>
              </Link>
            );
          })}
        <Link href="/practice">
          <Picture name="bullseye" size={32} />
          <strong>Luyện tập</strong>
          <span>Tự chọn từ và dạng bài</span>
        </Link>
      </div>

      <aside className="today-side" aria-label="Cảnh giới và chuỗi ngày">
        <CultivationCard variant="today" />
        <section className="panel today-streak" aria-labelledby="streak-title">
          <StreakFire streak={streak} />
          <div className="today-streak-copy">
            <h2 id="streak-title">Chuỗi ngày</h2>
            <p className="today-streak-total">
              <strong className="today-streak-value">{streak}</strong> ngày liên tiếp
            </p>
            <p className="today-streak-note">
              {studied.has(today)
                ? "Hôm nay đã giữ lửa."
                : streak
                  ? "Trả lời một câu để giữ lửa hôm nay."
                  : "Trả lời một câu để nhóm lửa."}
            </p>
          </div>
          <ol className="today-week" aria-label="Chuỗi học tuần này">
            {week.current.map(({ day, future }, index) => (
              <li
                key={day}
                data-studied={studied.has(day) || undefined}
                data-future={future || undefined}
                data-today={day === today || undefined}
              >
                <span>
                  {labels[index]}
                  <span className="sr-only">
                    {" "}
                    {future ? "chưa tới" : studied.has(day) ? "đã học" : "chưa học"}
                    {day === today ? ", hôm nay" : ""}
                  </span>
                </span>
                <span className="today-week-mark" aria-hidden="true">
                  {studied.has(day) ? <Icon name="check" size={16} /> : Number(day.slice(8))}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  );
}
