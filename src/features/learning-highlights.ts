import { coreItemIds } from "../domain/lexicon";
import { scoredAnswer } from "../domain/context";
import { dayKey, INTERVALS, nextDue } from "../domain/learning";
import { shuffleSeeded } from "../domain/random";
import { isWordStable, skillOf, type SkillProgress } from "../domain/skills";
import type { AnswerEvent, Snapshot, Word } from "../domain/types";

export function hasStableSkills(word: Word, progress: Snapshot["progress"], skills: SkillProgress) {
  const ids = coreItemIds(word);
  return ids.every((id) => skills[id]?.recognition && skills[id]?.recall) && isWordStable(word, progress, skills);
}

export function progressTotals(words: readonly Word[], progress: Snapshot["progress"], skills: SkillProgress) {
  let learned = 0;
  let stable = 0;
  for (const word of words) {
    if (progress[word.id] || word.learningItems?.some(({ id }) => progress[id])) learned++;
    if (hasStableSkills(word, progress, skills)) stable++;
  }
  return { learned, stable };
}

export function sevenDayForecast(
  words: readonly Word[],
  nextReview: (word: Word) => number | undefined,
  at: number,
  timezone: string,
) {
  const today = dayKey(at, timezone);
  const date = new Date(`${today}T00:00:00Z`);
  const days = Array.from({ length: 7 }, () => {
    const day = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 1);
    return { day, count: 0 };
  });
  const schedule = new Map(days.map((entry) => [entry.day, entry]));
  const seen = new Set<string>();
  for (const word of words) {
    if (seen.has(word.id)) continue;
    seen.add(word.id);
    const dueAt = nextReview(word);
    if (dueAt === undefined || !Number.isFinite(dueAt)) continue;
    const dueDay = dayKey(dueAt, timezone);
    const entry = schedule.get(dueDay < today ? today : dueDay);
    if (entry) entry.count++;
  }
  const total = days.reduce((sum, { count }) => sum + count, 0);
  // Use the same estimate of three review words per minute as Today.
  return { days, total, minutesPerDay: Math.ceil(total / (days.length * 3)) };
}

export function recentSkillBreakdown(
  skills: SkillProgress,
  ids: ReadonlySet<string>,
  events: readonly Pick<AnswerEvent, "at" | "wordId" | "questionKind" | "correct">[],
  at: number,
  timezone: string,
) {
  const empty = () => ({ boxes: INTERVALS.map(() => 0), correct: 0, total: 0 });
  const result = { recognition: empty(), recall: empty() };
  const skillNames = ["recognition", "recall"] as const;
  for (const id of ids) {
    for (const skill of skillNames) {
      const box = skills[id]?.[skill]?.box;
      if (box && box >= 1 && box <= INTERVALS.length) result[skill].boxes[box - 1]++;
    }
  }
  const cutoff = nextDue(at, -29, timezone);
  for (const event of events) {
    if (
      !ids.has(event.wordId) ||
      !scoredAnswer(event) ||
      !Number.isFinite(event.at) ||
      event.at < cutoff ||
      event.at > at
    )
      continue;
    const skill = skillOf(event.questionKind);
    if (!skill) continue;
    result[skill].total++;
    result[skill].correct += Number(event.correct);
  }
  return result;
}

export function pickDailyWord(words: Word[], dueIds: readonly string[], day: string, savedId?: string) {
  const byId = new Map(words.map((word) => [word.id, word]));
  return (
    (savedId ? byId.get(savedId) : undefined) ??
    dueIds.flatMap((id) => byId.get(id) ?? [])[0] ??
    shuffleSeeded(words, day)[0]
  );
}

export function twelveWeekActivity(
  events: readonly Pick<AnswerEvent, "day" | "correct" | "questionKind">[],
  today: string,
) {
  const counts = new Map<string, number>();
  for (const event of events) {
    if (event.correct && scoredAnswer(event)) counts.set(event.day, (counts.get(event.day) ?? 0) + 1);
  }
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7) - 77);
  return Array.from({ length: 84 }, () => {
    const day = start.toISOString().slice(0, 10);
    const count = counts.get(day) ?? 0;
    const level = count >= 10 ? 4 : count >= 6 ? 3 : count >= 3 ? 2 : count > 0 ? 1 : 0;
    start.setUTCDate(start.getUTCDate() + 1);
    return { day, count, level, future: day > today };
  });
}

export function weekComparison(days: ReturnType<typeof twelveWeekActivity>) {
  const current = days.slice(-7);
  const elapsed = current.filter(({ future }) => !future).length;
  const count = current.slice(0, elapsed).reduce((sum, day) => sum + day.count, 0);
  const previous = days.slice(-14, -14 + elapsed).reduce((sum, day) => sum + day.count, 0);
  return { current, count, previous };
}
