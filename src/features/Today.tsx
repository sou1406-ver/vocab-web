"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flame } from "lucide-react";
import { activeBook } from "../data/catalog";
import { useApp } from "../state/provider";
import { useMemo } from "react";
import { dayKey, introducedToday, TIMEZONE } from "../domain/learning";
import { planReviews, replaySkills } from "../domain/skills";
import { shuffleSeeded } from "../domain/random";
import { learningStreak } from "../domain/streak";
import { CultivationCard } from "../components/CultivationCard";
import { LessonEntry } from "../components/LessonEntry";
import { Icon } from "../shared/ui";
import { mergeReviewGroups, needsLearning, studyWords } from "../domain/lexicon";
import { DailyWord } from "./DailyWord";
import { getLessonOverview } from "./lessons-overview";

export function Today() {
  const { data, start, startReview, busy, ready, profileKey, clock } = useApp();
  const router = useRouter();
  const at = Date.now();
  const book = activeBook(data.settings);
  const catalog = book.catalog;
  const all = studyWords([...catalog.words, ...data.customWords]);
  const skills = useMemo(
    () => replaySkills(data.events, data.settings.timezone),
    [data.events, data.settings.timezone],
  );
  const plan = planReviews(
    data.progress,
    skills,
    all.map((word) => word.id),
    at,
    data.settings.timezone,
  );
  const grouped = mergeReviewGroups(plan.due, plan.extra, all);
  const due = grouped.due;
  const dailyWordDay = dayKey(clock, TIMEZONE);
  const dailyWordKey = `vocab:daily-word:${profileKey}:${book.id}`;
  const dailyWords = [...catalog.words, ...data.customWords];
  const wordGroups = new Map(all.map((word) => [word.id, word.groupWordId ?? word.id]));
  const dailyDueIds = due.map(({ wordId }) => wordGroups.get(wordId) ?? wordId);
  const introduced = introducedToday(data, at);
  const remaining = Math.max(0, data.settings.dailyNew - introduced);
  const active = data.session?.phase === "complete" ? null : data.session;
  const lesson =
    catalog.lessons.find((item) =>
      catalog.words.some((word) => word.lesson === item.id && needsLearning(word, data)),
    ) ?? catalog.lessons[0];
  const nextWords = catalog.words.filter((word) => word.lesson === lesson.id && needsLearning(word, data)).slice(0, 5);
  const lessonOverview = useMemo(
    () => getLessonOverview(catalog, data.progress, data.events, data.settings.timezone, clock),
    [catalog, data.progress, data.events, data.settings.timezone, clock],
  );
  const nextLessonIndex = lessonOverview.findIndex((item) => item.lesson.id === lesson.id);
  const dailyGoal = Math.min(100, (introduced / data.settings.dailyNew) * 100);
  const streak = learningStreak(data.events, at);
  const studiedToday = data.events.some((event) => Number.isFinite(event.at) && dayKey(event.at) === dayKey(at));
  const doPrimary = async () => {
    if (active) return router.push("/study");
    if (due.length) {
      // Up to 20 due words, plus a few older words quietly checked in the skill they have not been tested in yet.
      const items = shuffleSeeded([...due.slice(0, 20), ...grouped.extra.slice(0, 3)], `review:${at}`).flatMap(
        (item) => {
          const word = all.find((candidate) => candidate.id === item.wordId);
          return word ? [{ word, skill: item.skill }] : [];
        },
      );
      if (await startReview(items, "Ôn từ đến hạn")) router.push("/study");
      return;
    }
    if (!nextWords.length) return router.push("/lessons");
    if (await start(nextWords, "learn", `Bài ${lesson.id} · ${lesson.title}`)) router.push("/study");
  };
  return (
    <div className="page today-page">
      <div className="page-heading">
        <h1 tabIndex={-1}>Hôm nay</h1>
      </div>
      <section className="study-hero today-hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h2 id="hero-title">{active ? "Lượt học đang làm" : "Lượt học hôm nay"}</h2>
          <p className="today-workload">
            {remaining} từ mới
            {due.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="today-due">{due.length} từ cần ôn</span>
              </>
            )}
          </p>
          <button className="button hero-button" disabled={!ready || busy} onClick={() => void doPrimary()}>
            {active ? "Tiếp tục học" : "Bắt đầu học"}
            <Icon name="arrow" />
          </button>
          {active && (
            <p className="hero-footnote">
              {active.title} · Bạn đã làm {active.index}/{active.questions.length} câu.
            </p>
          )}
        </div>
        <div className="today-daily-goal">
          <div
            className="goal-circle"
            role="progressbar"
            aria-label="Mục tiêu từ mới hôm nay"
            aria-valuenow={Math.min(introduced, data.settings.dailyNew)}
            aria-valuemax={data.settings.dailyNew}
            aria-valuemin={0}
            aria-valuetext={`${introduced} trên ${data.settings.dailyNew} từ mới`}
          >
            <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
              <circle cx="50" cy="50" r="46" />
              <circle
                className="goal-circle-progress"
                cx="50"
                cy="50"
                r="46"
                pathLength="100"
                strokeDasharray={`${dailyGoal} 100`}
                transform="rotate(-90 50 50)"
              />
            </svg>
            <div>
              <b>
                {introduced}
                <span>/{data.settings.dailyNew}</span>
              </b>
              <small>từ mới</small>
            </div>
          </div>
          <Link href="/settings">Điều chỉnh mục tiêu</Link>
        </div>
      </section>
      <DailyWord
        key={`${dailyWordKey}:${dailyWordDay}`}
        day={dailyWordDay}
        storageKey={dailyWordKey}
        words={dailyWords}
        dueIds={dailyDueIds}
      />
      <div className="today-highlights">
        <CultivationCard />
        <section className="panel streak-card" aria-labelledby="streak-title">
          <Flame className="streak-icon" size={28} aria-hidden="true" />
          <h2 id="streak-title">
            <span className="today-streak-count">{streak}</span> ngày liên tiếp
          </h2>
          <p className="muted">
            {studiedToday
              ? "Bạn đã giữ nhịp học hôm nay."
              : streak
                ? "Học một lượt hôm nay để nối dài chuỗi."
                : "Bắt đầu hôm nay, từng chút thành thói quen."}
          </p>
        </section>
      </div>
      <section className="panel learning-panel">
        <div className="section-heading">
          <h2>Tiếp tục hành trình</h2>
          <Link className="text-link" href="/lessons">
            Tất cả bài học <Icon name="arrow" size={17} />
          </Link>
        </div>
        <ul className="lessons-entries">
          {lessonOverview.slice(nextLessonIndex, nextLessonIndex + 3).map((item) => (
            <LessonEntry key={item.lesson.id} item={item} bookId={book.id} next={item.lesson.id === lesson.id} />
          ))}
        </ul>
      </section>
    </div>
  );
}
