import { dayKey } from "./learning";
import { isContextQuestion } from "./context";
import { learningItems } from "./lexicon";
import { firstLearnSense } from "./learn-flow";
import type { ReviewItem } from "./skills";
import type { Question, Snapshot, Word } from "./types";

export const todayReviewLimit = 15;

export function limitTodayReview(snapshot: Snapshot): Snapshot {
  const { session } = snapshot;
  if (session?.mode !== "review" || session.questions.length <= todayReviewLimit) return snapshot;
  const questions: Question[] = [];
  for (const question of session.questions) {
    const group = question.senseCheck;
    if (
      group &&
      !questions.some((item) => item.senseCheck?.wordId === group.wordId) &&
      questions.length + group.itemIds.length > todayReviewLimit
    )
      break;
    if (questions.length === todayReviewLimit) break;
    questions.push(question);
  }
  return { ...snapshot, session: { ...session, questions } };
}

export function withTodayRecap(snapshot: Snapshot, newWords: readonly Word[], recap: readonly Word[]): Snapshot {
  const { session } = snapshot;
  if (session?.mode !== "learn" || !recap.length) return snapshot;
  const questions = [...session.questions];
  const size = Math.floor(newWords.length / 4);
  for (const [index, word] of recap.slice(0, size).entries()) {
    const after = newWords[index * 4 + 1].id;
    const position = questions.findLastIndex(
      (question) => !isContextQuestion(question) && (question.senseCheck?.wordId ?? question.wordId) === after,
    );
    if (position < 1) continue;
    questions.splice(position + 1, 0, {
      kind: "recall",
      wordId: word.id,
      prompt: word.meaning,
      answer: word.text,
      options: [],
      todayRecap: true,
    });
  }
  return { ...snapshot, session: { ...session, questions } };
}

export function todayAction(newCount: number, dueCount: number) {
  if (dueCount && (!newCount || dueCount > 10)) return "review";
  return newCount ? "learn" : null;
}

export function todayLearnPlan(
  words: readonly Word[],
  due: readonly ReviewItem[],
  snapshot: Snapshot,
  at: number,
  reviewWords: readonly Word[] = words,
) {
  const today = dayKey(at, snapshot.settings.timezone);
  const practicedToday = new Set(
    snapshot.events.filter((event) => event.day === today && event.mode === "learn").map((event) => event.wordId),
  );
  const items = reviewWords.flatMap(learningItems);
  const heads = new Map(items.map((item) => [item.id, item.groupWordId ?? item.id]));
  const learnedToday = new Set([...practicedToday].map((id) => heads.get(id) ?? id));
  const newWords = words
    .filter((word) => !learnedToday.has(word.id) && !snapshot.progress[firstLearnSense(word).id]?.tested)
    .slice(0, snapshot.settings.dailyNew);
  const newIds = new Set(newWords.map(({ id }) => id));
  const usedForRecap = new Set(
    snapshot.events
      .filter((event) => event.day === today && event.mode === "practice")
      .map((event) => heads.get(event.wordId) ?? event.wordId),
  );
  const eligible = (id: string) =>
    snapshot.progress[id]?.tested && !newIds.has(heads.get(id) ?? id) && !usedForRecap.has(heads.get(id) ?? id);
  const weak = items
    .filter(({ id }) => eligible(id) && (snapshot.progress[id]?.incorrect ?? 0) > 0)
    .filter(
      ({ id }) =>
        !learnedToday.has(heads.get(id) ?? id) ||
        snapshot.events.some(
          (event) => event.wordId === id && event.day === today && event.mode === "learn" && !event.correct,
        ),
    )
    .sort((a, b) => snapshot.progress[b.id].incorrect - snapshot.progress[a.id].incorrect);
  const byId = new Map(items.map((item) => [item.id, item]));
  const pool = [
    ...due.flatMap(({ wordId }) =>
      eligible(wordId) && !learnedToday.has(heads.get(wordId) ?? wordId) && byId.has(wordId) ? [byId.get(wordId)!] : [],
    ),
    ...weak,
  ];
  const seen = new Set<string>();
  const recap = pool
    .filter((word) => {
      const id = word.groupWordId ?? word.id;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, Math.floor(newWords.length / 4));
  return { newWords, recap };
}
