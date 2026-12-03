import { learningItems, mergeReviewGroups } from "../domain/lexicon";
import { dayKey, INTERVALS, nextDue } from "../domain/learning";
import { planReviews, replaySkills, TWO_SKILL_SINCE, type ReviewItem } from "../domain/skills";
import type { Snapshot, Word } from "../domain/types";

export function wordOverview(words: readonly Word[], { progress, events, settings }: Snapshot, clock: number) {
  const skills = replaySkills(events, settings.timezone);
  const items = words.flatMap(learningItems);
  const byItemId = new Map(items.map((item) => [item.id, item]));
  const canonicalId = (id: string) => byItemId.get(id)?.groupWordId ?? id;
  const plan = planReviews(progress, skills, byItemId.keys(), clock, settings.timezone);
  const reviews = mergeReviewGroups(plan.due, plan.extra, items);
  const dueByWord = new Map<string, ReviewItem>(reviews.due.map((item) => [canonicalId(item.wordId), item]));
  const stats = new Map(
    words.map((word) => {
      const ids = new Set([word.id, ...learningItems(word).map(({ id }) => id)]);
      const entries = [...ids].flatMap((id) => (progress[id] ? [progress[id]] : []));
      const due = dueByWord.get(word.id);
      return [
        word.id,
        {
          started: entries.length > 0,
          learned: entries.some((entry) => entry.tested),
          incorrect: entries.reduce((total, entry) => total + entry.incorrect, 0),
          due,
        },
      ] as const;
    }),
  );
  const nextReview = (word: Word) => {
    const targets = learningItems(word);
    const today = dayKey(clock, settings.timezone);
    const reviewedToday = targets.some(
      ({ id }) =>
        progress[id]?.reviewedDay === today ||
        Object.values(skills[id] ?? {}).some((state) => state.reviewedDay === today),
    );
    const earliest = reviewedToday ? nextDue(clock, 1, settings.timezone) : 0;
    const scheduled = targets.flatMap(({ id }) => {
      const record = progress[id];
      if (!record?.tested) return [];
      const known = Object.values(skills[id] ?? {});
      if (!known.length) return [Math.max(record.dueAt, earliest)];
      const dates = known.map(({ dueAt }) => dueAt);
      if (known.length === 1 && record.startedAt >= TWO_SKILL_SINCE) {
        dates.push(nextDue(record.startedAt, INTERVALS[0], settings.timezone));
      }
      return dates.map((date) => Math.max(date, earliest));
    });
    return scheduled.length ? Math.min(...scheduled) : undefined;
  };
  return { stats, reviews, skills, byItemId, canonicalId, nextReview };
}
