"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { activeBook } from "../data/catalog";
import { useApp } from "../state/provider";
import { useMemo } from "react";
import { introducedToday } from "../domain/learning";
import { planReviews, replaySkills } from "../domain/skills";
import { shuffleSeeded } from "../domain/random";
import { learningStreak } from "../domain/streak";
import { mergeReviewGroups, needsLearning, studyWords } from "../domain/lexicon";

export function Today() {
  const { data, start, startReview, busy, ready } = useApp();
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
  const introduced = introducedToday(data, at);
  const remaining = Math.max(0, data.settings.dailyNew - introduced);
  const active = data.session && data.session.phase !== "complete";
  const lesson =
    catalog.lessons.find((item) =>
      catalog.words.some((word) => word.lesson === item.id && needsLearning(word, data)),
    ) ?? catalog.lessons[0];
  const nextWords = catalog.words.filter((word) => word.lesson === lesson.id && needsLearning(word, data)).slice(0, 5);
  const streak = learningStreak(data.events, at);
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
  const count = active
    ? new Set(data.session!.questions.slice(data.session!.index).map((q) => q.senseCheck?.wordId ?? q.wordId)).size
    : due.length
      ? Math.min(20, due.length) + Math.min(3, grouped.extra.length)
      : nextWords.length;
  return (
    <div className="page today-page today-minimal">
      <h1 tabIndex={-1}>Hôm nay</h1>
      <button className="button primary today-start" disabled={!ready || busy} onClick={() => void doPrimary()}>
        {active ? "Tiếp tục" : "Bắt đầu"} ({count} từ)
      </button>
      <div className="today-lines">
        <p className="today-due">{due.length} từ đến hạn ôn</p>
        <p className="today-workload">{remaining} từ mới trong mục tiêu hôm nay</p>
        <p>
          <span className="today-streak-count">{streak}</span> ngày liên tiếp
        </p>
      </div>
      <div className="today-links">
        <Link className="text-link" href="/lessons">
          Chọn bài học
        </Link>
        <Link className="text-link" href="/progress">
          Xem tiến độ
        </Link>
      </div>
    </div>
  );
}
