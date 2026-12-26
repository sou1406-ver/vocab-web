import { normalizeAnswer } from "../domain/learning";
import { confusableWords, glosses, meaningsOverlap } from "../domain/meanings";
import { shuffleSeeded } from "../domain/random";
import type { Catalog, MatchQuestion, Snapshot, Word } from "../domain/types";

export { glosses as matchGlosses, meaningsOverlap as matchMeaningsOverlap };

export function makeMatchQuestions(
  catalog: Catalog,
  topicId: string,
  progress: Snapshot["progress"],
  sessionId: string,
): MatchQuestion[] {
  const lessons = new Set(catalog.lessons.filter((lesson) => lesson.topicId === topicId).map((lesson) => lesson.id));
  return matchGroup(
    catalog.words.filter((word) => lessons.has(word.lesson)),
    catalog.version,
    topicId,
    progress,
    sessionId,
  );
}

/** One board of six pairs whose meanings cannot be mixed up, learned words first; empty when there are too few. */
export function matchGroup(
  words: readonly Word[],
  version: string,
  topicId: string,
  progress: Snapshot["progress"],
  sessionId: string,
): MatchQuestion[] {
  const pool = words.filter((word) => normalizeAnswer(word.text) && glosses(word.meaning).length);
  const candidates = [
    ...shuffleSeeded(
      pool.filter((word) => progress[word.id]?.tested),
      `${sessionId}:${topicId}:tested`,
    ),
    ...shuffleSeeded(
      pool.filter((word) => !progress[word.id]?.tested),
      `${sessionId}:${topicId}:untested`,
    ),
  ];
  const chosen: Word[] = [];
  for (const word of candidates) {
    if (
      chosen.some(
        (other) =>
          other.id === word.id ||
          normalizeAnswer(other.text) === normalizeAnswer(word.text) ||
          confusableWords(other, word) ||
          meaningsOverlap(other.meaning, word.meaning),
      )
    )
      continue;
    chosen.push(word);
    if (chosen.length === 6) break;
  }
  if (chosen.length !== 6) return [];
  return shuffleSeeded(chosen, `${sessionId}:${topicId}:left`).map((word) => ({
    kind: "match",
    wordId: word.id,
    prompt: word.text,
    answer: word.meaning,
    groupId: `${sessionId}:match:${topicId}`,
    sourceId: `match:${topicId}:${word.id}`,
    sourceVersion: version,
  }));
}
