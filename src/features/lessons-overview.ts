import { studyWords } from "../domain/lexicon";
import { planReviews, replaySkills } from "../domain/skills";
import type { Catalog, Snapshot } from "../domain/types";

type DotState = "new" | "learned" | "due";
export type LessonStatus = "new" | "started" | "done";

export function getLessonOverview(
  catalog: Catalog,
  progress: Snapshot["progress"],
  events: Snapshot["events"],
  timezone: string,
  at: number,
) {
  const groups = new Map(studyWords(catalog.words).map((word) => [word.id, word.groupWordId ?? word.id]));
  const started = new Set([...groups].flatMap(([id, group]) => (progress[id] ? [group] : [])));
  const { due } = planReviews(progress, replaySkills(events, timezone), groups.keys(), at, timezone);
  const dueWords = new Set(due.map(({ wordId }) => groups.get(wordId)));
  const byLesson = new Map<number, typeof catalog.words>();
  for (const word of catalog.words) {
    const words = byLesson.get(word.lesson) ?? [];
    words.push(word);
    byLesson.set(word.lesson, words);
  }
  return catalog.lessons.map((lesson) => {
    const words = byLesson.get(lesson.id) ?? [];
    let learned = 0;
    let due = 0;
    const dots = words.map((word) => {
      const tested = Boolean(progress[word.id]?.tested);
      const isDue = dueWords.has(word.id);
      if (tested) learned++;
      if (isDue) due++;
      const state: DotState = isDue ? "due" : tested ? "learned" : "new";
      return { wordId: word.id, state };
    });
    const total = words.length;
    const status: LessonStatus =
      total > 0 && learned === total
        ? "done"
        : words.some((word) => started.has(word.id) || progress[word.id])
          ? "started"
          : "new";
    return { lesson, dots, total, learned, due, status };
  });
}

export type LessonOverview = ReturnType<typeof getLessonOverview>[number];
