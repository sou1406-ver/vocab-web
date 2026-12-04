"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleCheck, Headphones, ListChecks, Pencil, Shuffle } from "lucide-react";
import { useMemo, useState } from "react";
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

const vietnamDate = new Intl.DateTimeFormat("vi-VN", { weekday: "long", timeZone: TIMEZONE });
const labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function Today({ doneArt }: { doneArt?: string }) {
  const { data, start, startReview, startExercises, busy, ready, profileKey, clock } = useApp();
  const router = useRouter();
  const [error, setError] = useState("");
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
      available: weak.length > 0,
      action: () => run(() => start(weak.slice(0, 5), "practice", "Luyện từ hay sai")),
    },
    {
      title: "Đặt câu",
      description: learnableWriting.length ? "Dùng từ đã học" : "Mở sau khi học từ",
      Icon: Pencil,
      available: learnableWriting.length > 0,
      action: () => run(() => startExercises(learnableWriting, "Đặt câu với từ đã học")),
    },
  ];

  const dailyWordDay = dayKey(clock, TIMEZONE);
  const dailyWordKey = `vocab:daily-word:${profileKey}:${book.id}`;
  const todayUtc = new Date(`${dailyWordDay}T00:00:00Z`);
  const monday = todayUtc.getTime() - ((todayUtc.getUTCDay() + 6) % 7) * 86_400_000;
  const studied = new Set(data.events.filter(({ at }) => Number.isFinite(at)).map(({ at }) => dayKey(at, TIMEZONE)));
  const streak = learningStreak(data.events, clock);
  const dueWords = due.flatMap(({ wordId, skill }) => {
    const canonical = overview.canonicalId(wordId);
    const word = words.find((word) => word.id === canonical);
    const box =
      overview.skills[wordId]?.[skill]?.box ?? (overview.skills[wordId] ? undefined : data.progress[wordId]?.box);
    return word ? [{ word, box }] : [];
  });
  const currentGoal = Math.min(introduced, data.settings.dailyNew);

  return (
    <div className="page today-page today-dashboard">
      <header className="today-heading">
        <h1 tabIndex={-1}>Hôm nay</h1>
        <p className="muted">
          {vietnamDate.format(clock)}, {Number(dailyWordDay.slice(8))}/{Number(dailyWordDay.slice(5, 7))}
        </p>
      </header>
      <div className="today-columns">
        <div className="today-main">
          <section className="today-session" aria-labelledby="hero-title">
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
                  <h2 id="hero-title">{active ? `Đang dở: ${active.title}` : "Lượt hôm nay"}</h2>
                  {active && (
                    <span className="today-session-position">
                      {active.index}/{active.questions.length} câu
                    </span>
                  )}
                </header>
                <p className="today-workload">
                  {due.length ? (
                    <span className="today-review-count">
                      <strong>{due.length}</strong> <span>từ cần ôn</span>
                    </span>
                  ) : (
                    <span className="today-no-review muted">Không có từ cần ôn</span>
                  )}
                  <span className="muted">
                    <strong data-zero={remaining === 0 || undefined}>{remaining}</strong> <span>từ mới</span>
                  </span>
                  <span className="muted">
                    <strong aria-hidden="true">~{minutes}</strong> <span className="sr-only">khoảng {minutes} </span>
                    <span>phút</span>
                  </span>
                </p>
                <div className="today-meter">
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label="Mục tiêu từ mới hôm nay"
                    aria-valuenow={currentGoal}
                    aria-valuemax={data.settings.dailyNew}
                    aria-valuemin={0}
                  >
                    <span style={{ width: `${(currentGoal / data.settings.dailyNew) * 100}%` }} />
                  </div>
                  <span className="muted">
                    {introduced}/{data.settings.dailyNew} từ mới
                  </span>
                </div>
                <div className="today-session-actions">
                  <Button
                    type="button"
                    className="primary today-start min-h-11 font-semibold"
                    disabled={!ready || busy}
                    onClick={begin}
                  >
                    {active ? "Tiếp tục học" : "Bắt đầu"} <ArrowRight data-icon="inline-end" aria-hidden="true" />
                  </Button>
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
          <section id="today-practice" className="today-practice" aria-labelledby="today-practice-title">
            <h2 id="today-practice-title">Luyện nhanh</h2>
            <div className="today-practice-grid">
              {quick.map(({ title, description, Icon: PracticeIcon, available, action }) => (
                <Button
                  key={title}
                  type="button"
                  variant="ghost"
                  className="today-practice-action h-auto min-h-11 w-full justify-start rounded-none px-3 py-3 text-left whitespace-normal focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-100"
                  disabled={busy || !available}
                  onClick={() => void action()}
                >
                  <span className="today-practice-icon">
                    <PracticeIcon data-icon="inline-start" aria-hidden="true" />
                  </span>
                  <span className="today-practice-label">
                    <strong>{title}</strong>
                    <span className="muted">{description}</span>
                  </span>
                </Button>
              ))}
            </div>
          </section>
          {weak.length > 0 && (
            <section className="panel today-word-list" aria-labelledby="today-weak-title">
              <h2 id="today-weak-title">Từ hay sai</h2>
              <ul>
                {weak.slice(0, 5).map((word) => (
                  <li key={word.id}>
                    <Link href={`/library?filter=weak&word=${encodeURIComponent(word.id)}`}>
                      <strong lang="en">{word.text}</strong>
                      <span className="muted">{word.meaning}</span>
                      <small className="muted">sai {overview.stats.get(word.id)?.incorrect} lần</small>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside className="today-side" aria-label="Nhịp học và từ hôm nay">
          <section className="panel today-streak" aria-labelledby="streak-title">
            <h2 id="streak-title">
              {streak ? (
                <>
                  <strong className="today-streak-count">{streak}</strong> ngày liên tiếp
                </>
              ) : (
                <>
                  Bắt đầu chuỗi hôm nay <span className="today-streak-count sr-only">0</span>
                </>
              )}
            </h2>
            <ol className="today-week" aria-label="Tuần này">
              {labels.map((label, index) => {
                const day = new Date(monday + index * 86_400_000).toISOString().slice(0, 10);
                return (
                  <li key={day}>
                    <span
                      className="today-week-dot"
                      data-studied={studied.has(day) || undefined}
                      aria-hidden="true"
                      data-today={day === dailyWordDay || undefined}
                    />
                    <span>
                      {label}
                      <span className="sr-only">
                        {" "}
                        {studied.has(day) ? "đã học" : "chưa học"}
                        {day === dailyWordDay ? ", hôm nay" : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
          <DailyWord
            key={`${dailyWordKey}:${dailyWordDay}`}
            day={dailyWordDay}
            storageKey={dailyWordKey}
            words={words}
            dueIds={due.map(({ wordId }) => overview.canonicalId(wordId))}
            onPractice={practiceWord}
          />
          <CultivationCard compact />
        </aside>
      </div>
    </div>
  );
}
