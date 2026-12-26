import { FIRST_STORY_DAY, type StoryDay } from "../../domain/story";
import { Icon } from "../../shared/ui";

const names = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const labels: Record<StoryDay | "missed" | "future" | "today", string> = {
  done: "đã xong đúng ngày",
  late: "đã làm bù",
  missed: "chưa làm",
  future: "chưa tới",
  today: "hôm nay, chưa làm",
};
const shift = (month: string, by: number) => {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
};

export function StoryCalendar({
  month,
  today,
  picked,
  days,
  onMonth,
  onPick,
}: {
  month: string;
  today: string;
  picked: string;
  days: ReadonlyMap<string, StoryDay>;
  onMonth: (month: string) => void;
  onPick: (day: string) => void;
}) {
  const first = new Date(`${month}-01T00:00:00Z`);
  const blanks = (first.getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells = Array.from({ length }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
  const finished = cells.filter((day) => days.has(day)).length;
  const open = cells.filter((day) => day <= today).length;
  return (
    <section className="panel story-calendar" aria-labelledby="story-month">
      <div className="story-month">
        <button
          type="button"
          className="icon-button"
          aria-label="Tháng trước"
          disabled={month <= FIRST_STORY_DAY.slice(0, 7)}
          onClick={() => onMonth(shift(month, -1))}
        >
          ‹
        </button>
        <h2 id="story-month">
          Tháng {Number(month.slice(5))}, {month.slice(0, 4)}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Tháng sau"
          disabled={month >= today.slice(0, 7)}
          onClick={() => onMonth(shift(month, 1))}
        >
          ›
        </button>
        <span className="muted">
          {finished}/{open} ngày
        </span>
      </div>
      <div className="story-days">
        {names.map((name) => (
          <span key={name} className="muted" aria-hidden="true">
            {name}
          </span>
        ))}
        {cells.map((day, index) => {
          const state = days.get(day) ?? (day > today ? "future" : day === today ? "today" : "missed");
          return (
            <button
              key={day}
              type="button"
              data-state={state}
              data-today={day === today || undefined}
              style={index ? undefined : { gridColumnStart: blanks + 1 }}
              disabled={day > today}
              aria-pressed={day === picked}
              aria-label={`Ngày ${index + 1}, ${labels[state]}`}
              onClick={() => onPick(day)}
            >
              {index + 1}
              {days.has(day) && <Icon name="check" size={14} />}
            </button>
          );
        })}
      </div>
      <ul className="story-key">
        <li data-state="done">Đúng ngày</li>
        <li data-state="late">Làm bù</li>
        <li data-state="missed">Chưa làm</li>
      </ul>
    </section>
  );
}
