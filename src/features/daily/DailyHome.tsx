"use client";
import Link from "next/link";
import { DAILY_SIZE, dailyCount, type DailyKind } from "../../domain/daily";
import { dayKey } from "../../domain/learning";
import { Chip } from "../../shared/ui";
import { Headphones, ListChecks } from "@/shared/icons";
import { useApp } from "../../state/provider";
import "./daily.css";

const cards: { kind: DailyKind; title: string; text: string }[] = [
  { kind: "part-5", title: "Part 5", text: "5 câu chọn từ đúng, có giải thích. Khoảng 3 phút." },
  { kind: "dictation", title: "Nghe chép", text: "Nghe 5 câu, gõ từ còn thiếu. Có 2 câu từ phim. Khoảng 5 phút." },
];

export function DailyHome() {
  const { data, clock } = useApp();
  const day = dayKey(clock, data.settings.timezone);
  return (
    <div className="page daily-page">
      <header className="daily-heading">
        <h1 tabIndex={-1}>Thử thách hôm nay</h1>
        <p className="muted">Ưu tiên từ bạn đã học. Mỗi ngày một bộ mới.</p>
      </header>
      <div className="daily-cards">
        {cards.map(({ kind, title, text }) => {
          const count = Math.min(DAILY_SIZE, dailyCount(data.events, day, kind));
          const done = count === DAILY_SIZE;
          return (
            <section className="panel daily-card" key={kind} aria-labelledby={`daily-${kind}`}>
              {kind === "dictation" ? <Headphones aria-hidden="true" /> : <ListChecks aria-hidden="true" />}
              <h2 id={`daily-${kind}`}>{title}</h2>
              <p>{text}</p>
              <p>
                <Chip tone={done ? "success" : "neutral"}>
                  {done ? "Xong hôm nay" : `Đã làm ${count}/${DAILY_SIZE}`}
                </Chip>
              </p>
              <div className="daily-actions">
                <Link className={`button ${done ? "secondary" : "primary"}`} href={`/daily/${kind}`}>
                  {done ? "Xem lại" : count ? "Làm tiếp" : "Bắt đầu"}
                  <span className="sr-only"> {title}</span>
                </Link>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
