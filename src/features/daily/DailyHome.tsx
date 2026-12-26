"use client";
import Link from "next/link";
import { useState } from "react";
import { SceneArt } from "../../components/SceneArt";
import { storyFor } from "../../data/stories";
import { DAILY_SIZE, dailyCount, type DailyKind } from "../../domain/daily";
import { dayKey } from "../../domain/learning";
import { storyDays } from "../../domain/story";
import { learningStreak } from "../../domain/streak";
import { Chip } from "../../shared/ui";
import { useApp } from "../../state/provider";
import { StoryCalendar } from "./StoryCalendar";
import "./daily.css";
import "./story.css";

const extras: { kind: DailyKind; title: string; text: string }[] = [
  { kind: "part-5", title: "Part 5", text: "5 câu chọn từ, có giải thích" },
  { kind: "dictation", title: "Nghe chép", text: "Nghe 5 câu, gõ từ còn thiếu" },
];

export function DailyHome() {
  const { data, clock } = useApp();
  const today = dayKey(clock, data.settings.timezone);
  const [picked, setPicked] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const days = storyDays(data.events);
  const story = storyFor(picked);
  const done = days.has(picked);
  const streak = learningStreak(data.events, clock);
  return (
    <div className="page daily-page daily-home">
      <header className="daily-heading">
        <h1 tabIndex={-1}>Thử thách ngày</h1>
        <p className="muted">Mỗi ngày một đoạn đọc ngắn: đoán từ mới, điền lại, rồi ôn vài từ cũ.</p>
      </header>
      <div className="story-home">
        <StoryCalendar month={month} today={today} picked={picked} days={days} onMonth={setMonth} onPick={setPicked} />
        <div className="story-side">
          <section className="story-card" data-late={picked !== today || undefined} aria-labelledby="story-title">
            <SceneArt scene={story.scene} />
            <h2 id="story-title">
              {picked === today ? "Hôm nay" : `Ngày ${Number(picked.slice(8))}/${Number(picked.slice(5, 7))}`}:{" "}
              {story.title}
            </h2>
            <p>
              {done ? (
                "Đã xong. Làm lại thì tính là ôn."
              ) : (
                <>
                  3 từ: <strong lang="en">{story.words.map(({ word }) => word.text).join(", ")}</strong>. Khoảng 4 phút.
                </>
              )}
            </p>
            <Link className="button primary" href={`/daily/story/${picked}`}>
              {done ? "Làm lại" : picked === today ? "Bắt đầu" : "Làm bù"}
            </Link>
          </section>
          <section className="story-streak">
            <strong>{streak}</strong>
            <p>
              <b>ngày liên tiếp</b>
              <br />
              Học theo bài hay làm thử thách đều giữ chuỗi. Làm bù chỉ lấp lịch, không nối lại chuỗi.
            </p>
          </section>
        </div>
      </div>
      <section aria-labelledby="daily-more">
        <h2 id="daily-more" className="story-more-title">
          Luyện thêm mỗi ngày
        </h2>
        <div className="story-more">
          {extras.map(({ kind, title, text }) => {
            const count = Math.min(DAILY_SIZE, dailyCount(data.events, today, kind));
            const finished = count === DAILY_SIZE;
            return (
              <Link className="panel" key={kind} href={`/daily/${kind}`}>
                <span>
                  <strong>{title}</strong>
                  <span className="muted">{text}</span>
                </span>
                <Chip tone={finished ? "success" : "neutral"}>
                  {finished ? "Xong hôm nay" : `Đã làm ${count}/${DAILY_SIZE}`}
                </Chip>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
