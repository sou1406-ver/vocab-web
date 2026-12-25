import Link from "next/link";
import { useMemo } from "react";
import type { Book } from "../data/catalog";
import { WordDots } from "../components/WordDots";
import type { Snapshot } from "../domain/types";
import { getLessonOverview } from "./lessons-overview";
import { WeeklyDelta } from "../shared/ui";
import { type sevenDayForecast, twelveWeekActivity, weekComparison } from "./learning-highlights";

const dateLabel = new Intl.DateTimeFormat("vi", { day: "numeric", month: "numeric", timeZone: "UTC" });

export function ActivityCalendar({ events, today }: { events: Snapshot["events"]; today: string }) {
  const days = useMemo(() => twelveWeekActivity(events, today), [events, today]);
  const week = weekComparison(days);
  const months = new Map<number, string>();
  days.forEach(({ day, future }, index) => {
    if (!future && (index === 0 || day.endsWith("-01"))) {
      months.set(Math.floor(index / 7) + 1, day.slice(0, 7));
    }
  });
  return (
    <section className="panel activity-calendar" aria-labelledby="activity-calendar-title">
      <div>
        <h2 id="activity-calendar-title" className="ui-section-title">
          Nhịp học 12 tuần
        </h2>
        <p className="muted">Số câu đúng mỗi ngày</p>
        <WeeklyDelta count={week.count} previous={week.previous} />
      </div>
      <div className="activity-calendar-chart">
        <div className="activity-calendar-body">
          <div className="activity-calendar-weekdays" aria-hidden="true">
            <span>T2</span>
            <span>T4</span>
            <span>T6</span>
            <span>CN</span>
          </div>
          <div className="activity-calendar-weeks">
            <div className="activity-calendar-months" aria-hidden="true">
              {[...months].map(([column, month]) => (
                <span key={month} style={{ gridColumn: column }}>
                  T{Number(month.slice(5))}
                </span>
              ))}
            </div>
            <ul className="activity-calendar-grid" role="list" aria-label="Lịch câu trả lời đúng">
              {days.map(({ day, count, level, future }) => {
                const label = `${dateLabel.format(new Date(day))} · ${count} câu đúng`;
                return (
                  <li
                    key={day}
                    data-day={day}
                    data-level={future ? undefined : level}
                    aria-hidden={future || undefined}
                    aria-label={future ? undefined : label}
                    title={future ? undefined : label}
                  />
                );
              })}
            </ul>
          </div>
        </div>
        <div className="activity-calendar-legend" aria-label="Ít đến nhiều câu đúng">
          <span>Ít</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <i data-level={level} aria-hidden="true" key={level} />
          ))}
          <span>Nhiều</span>
        </div>
      </div>
    </section>
  );
}

export function ReviewForecast({ forecast }: { forecast: ReturnType<typeof sevenDayForecast> }) {
  const { days, total, minutesPerDay } = forecast;
  const maximum = Math.max(1, ...days.map(({ count }) => count));
  return (
    <section className="review-forecast" aria-labelledby="review-forecast-title">
      <h2 id="review-forecast-title" className="ui-section-title">
        7 ngày tới
      </h2>
      <p className="muted">
        Tuần tới cần ôn {total} từ, khoảng {minutesPerDay} phút/ngày.
      </p>
      <ol className="review-forecast-days" aria-label="Số từ cần ôn theo ngày">
        {days.map(({ day, count }, index) => {
          const label = dateLabel.format(new Date(day));
          return (
            <li key={day} aria-label={`${index === 0 ? "Hôm nay, " : ""}${label}: ${count} từ đến hạn`}>
              <strong>{count}</strong>
              <span className="review-forecast-track" aria-hidden="true">
                <span style={{ blockSize: `${(100 * count) / maximum}%` }} />
              </span>
              <span className="muted">{index === 0 ? "Hôm nay" : label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function VocabularyMap({ book, data, clock }: { book: Book; data: Snapshot; clock: number }) {
  const { catalog } = book;
  const { progress, events, settings } = data;
  const lessons = useMemo(
    () => getLessonOverview(catalog, progress, events, settings.timezone, clock),
    [catalog, progress, events, settings.timezone, clock],
  );
  const topicLessons = (id: string) => lessons.filter(({ lesson }) => lesson.topicId === id);
  return (
    <section className="panel vocabulary-map" aria-labelledby="vocabulary-map-title">
      <header className="vocabulary-map-header">
        <div>
          <h2 id="vocabulary-map-title">Bản đồ {catalog.words.length} từ</h2>
          <p className="muted">{catalog.lessons.length} bài · Chọn một hàng để mở bài học</p>
        </div>
        <ul className="vocabulary-map-key" aria-label="Trạng thái từ">
          <li>
            <span className="lessons-dot" data-state="learned" aria-hidden="true" /> Đã học
          </li>
          <li>
            <span className="lessons-dot" data-state="due" aria-hidden="true" /> Đến hạn
          </li>
          <li>
            <span className="lessons-dot" aria-hidden="true" /> Chưa học
          </li>
        </ul>
      </header>
      <div className="vocabulary-map-groups">
        {catalog.topics.map((topic) => (
          <section key={topic.id}>
            <h3>
              {topic.title}
              <span>
                {topicLessons(topic.id).reduce((sum, item) => sum + item.learned, 0)}/
                {topicLessons(topic.id).reduce((sum, item) => sum + item.dots.length, 0)}
              </span>
            </h3>
            <ul>
              {topicLessons(topic.id).map((item) => (
                <li key={item.lesson.id}>
                  <Link href={`/books/${book.id}/lessons/${item.lesson.id}`}>
                    <span className="vocabulary-map-number">{String(item.lesson.id).padStart(2, "0")}</span>
                    <WordDots dots={item.dots} learned={item.learned} due={item.due} />
                    <span className="vocabulary-map-lesson" lang="en">
                      {item.lesson.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
