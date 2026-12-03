import type { Catalog, Snapshot, Word } from "./types";
import { planReviews, replaySkills } from "./skills";
import { studyWords } from "./lexicon";

export type WordDotState = "new" | "learned" | "due";
export interface LessonOverview {
  lesson: Catalog["lessons"][number];
  words: readonly Word[];
  dots: readonly { wordId: string; state: WordDotState }[];
  total: number;
  learned: number;
  due: number;
}

// One catalog pass builds ordered dots and counts for all lesson rows and the continuation.
export function lessonOverview(
  catalog: Catalog,
  data: Pick<Snapshot, "progress" | "events" | "settings">,
  at: number,
): LessonOverview[] {
  const items = studyWords(catalog.words);
  const groupIds = new Map(items.map((word) => [word.id, word.groupWordId ?? word.id]));
  const skills = replaySkills(data.events, data.settings.timezone);
  const dueIds = new Set(
    planReviews(data.progress, skills, groupIds.keys(), at, data.settings.timezone).due.map(
      (item) => groupIds.get(item.wordId)!,
    ),
  );
  const byLesson = new Map<number, Word[]>();
  for (const word of catalog.words) {
    const words = byLesson.get(word.lesson) ?? [];
    words.push(word);
    byLesson.set(word.lesson, words);
  }
  return catalog.lessons.map((lesson) => {
    const words = byLesson.get(lesson.id) ?? [];
    return {
      lesson,
      words,
      total: words.length,
      learned: words.filter((word) => data.progress[word.id]?.tested).length,
      due: words.filter((word) => dueIds.has(word.id)).length,
      dots: words.map((word) => ({
        wordId: word.id,
        state: dueIds.has(word.id) ? "due" : data.progress[word.id]?.tested ? "learned" : "new",
      })),
    };
  });
}
