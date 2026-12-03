import { scoredAnswer } from "../domain/context";
import { shuffleSeeded } from "../domain/random";
import type { AnswerEvent, Word } from "../domain/types";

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
