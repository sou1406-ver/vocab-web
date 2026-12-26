import { countLearnedWords, cultivationRealms } from "../domain/cultivation";
import { DAILY_SIZE, type DailyKind } from "../domain/daily";
import {
  advanceLearnFlow,
  advanceSession,
  answerQuestion,
  beginGroupedLearn,
  beginSession,
  dayKey,
  emptySnapshot,
  questionAnswerText,
} from "../domain/learning";
import type { LearnFlowStep } from "../domain/learn-flow";
import { learningItems, studyWords } from "../domain/lexicon";
import { simulateSnapshot, type SimulatedProgress } from "../domain/simulate";
import type { AnswerEvent, Catalog, Snapshot, Word } from "../domain/types";
import { bookOfWord, books, type Book } from "./catalog";
import { clipLines } from "./clips";

/*
 * Made-up snapshots for test mode (admin). They live in one browser tab and never reach IndexedDB or the cloud.
 */
const DAY = 86_400_000;

export const testPresets = {
  new: { label: "Người mới", values: { learned: 0, due: 0, streak: 0, introducedToday: 0 } },
  steady: { label: "Đang học đều", values: { learned: 50, due: 5, streak: 6, introducedToday: 4 } },
  done: { label: "Xong việc hôm nay", values: { learned: 60, due: 0, streak: 8, introducedToday: 10 } },
  behind: { label: "Dồn nhiều từ ôn", values: { learned: 90, due: 60, streak: 0, introducedToday: 0 } },
  finished: { label: "Học hết sách", values: { learned: 600, due: 0, streak: 45, introducedToday: 0 } },
} satisfies Record<string, { label: string; values: SimulatedProgress }>;
export type TestPreset = keyof typeof testPresets;

/** Words of the chosen book first, so a count larger than that book goes on with the other one. */
const wordsFrom = (book: Book) => [
  ...book.catalog.words,
  ...books.filter(({ id }) => id !== book.id).flatMap(({ catalog }) => catalog.words),
];

/** Counts are words, not senses: a word with several senses gets all of them. */
export function testSnapshot(
  current: Snapshot["settings"],
  book: Book,
  wanted: SimulatedProgress,
  at = Date.now(),
): Snapshot {
  const settings = { ...current, bookId: book.id };
  const words = wordsFrom(book);
  const clamp = (value: number, max: number) => Math.max(0, Math.min(max, Math.floor(value) || 0));
  const learned = clamp(wanted.learned, words.length);
  const chosen = words.slice(0, learned);
  const senses = (part: readonly Word[]) => studyWords(part).length;
  const items = studyWords(chosen);
  const snapshot = simulateSnapshot(
    settings,
    { ...book.catalog, words: items.length ? items : words },
    {
      learned: items.length,
      due: senses(chosen.slice(0, clamp(wanted.due, learned))),
      introducedToday: senses(chosen.slice(learned - clamp(wanted.introducedToday, learned))),
      streak: wanted.streak,
    },
    at,
  );
  for (const [index, { id, groupWordId }] of items.entries()) {
    const progress = snapshot.progress[id];
    if (groupWordId && groupWordId !== id) progress.groupWordId = groupWordId;
    // Some words answered wrongly and some already stable, so every status shows up.
    if (index % 9 === 4) progress.incorrect = 2;
    if (progress.dueAt > at && index % 3 === 2 && progress.box > 1) Object.assign(progress, { box: 5 });
  }
  return snapshot;
}

/** Moves every date back, so the site behaves as if that many days had gone by. The real clock is left alone. */
export function passDays(snapshot: Snapshot, days = 1): Snapshot {
  const { timezone } = snapshot.settings;
  const back = (time: number) => (time > 0 ? Math.max(0, time - days * DAY) : time);
  const backDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
  // Daily challenges carry their day in the session ID.
  const backId = (id: string) =>
    id.replace(/^(daily-[a-z0-9-]+?-)(\d{4}-\d{2}-\d{2})(-)/, (_, kind, day, dash) => kind + backDay(day) + dash);
  return {
    ...snapshot,
    progress: Object.fromEntries(
      Object.entries(snapshot.progress).map(([id, item]) => [
        id,
        {
          ...item,
          startedAt: back(item.startedAt),
          startedDay: backDay(item.startedDay),
          dueAt: back(item.dueAt),
          ...(item.reviewedDay ? { reviewedDay: backDay(item.reviewedDay) } : {}),
        },
      ]),
    ),
    events: snapshot.events.map((event) => ({
      ...event,
      id: backId(event.id),
      sessionId: backId(event.sessionId),
      ...(event.questionId ? { questionId: backId(event.questionId) } : {}),
      at: back(event.at),
      day: dayKey(back(event.at), timezone),
    })),
    history: snapshot.history.map((item) => ({ ...item, at: back(item.at) })),
  };
}

export type LessonStage = LearnFlowStep["kind"] | "question" | "complete";
export const lessonStages: readonly (readonly [LessonStage, string])[] = [
  ["guess", "Đoán nghĩa (phim hoặc câu)"],
  ["card", "Thẻ từ"],
  ["listen", "Nghe chọn từ"],
  ["match", "Nối từ với nghĩa"],
  ["tiles", "Xếp chữ cái"],
  ["drag", "Kéo từ vào câu"],
  ["arrange", "Xếp câu"],
  ["speak", "Đọc to"],
  ["question", "Chốt: gõ từ"],
  ["complete", "Kết quả lượt học"],
];

/** Answers every remaining question correctly. */
function finishCorrectly(snapshot: Snapshot, at: number): Snapshot {
  let next = snapshot;
  while (next.session && next.session.phase !== "complete") {
    const { id, index, questions, phase } = next.session;
    if (phase === "question") next = answerQuestion(next, id, index, questionAnswerText(questions[index]), false, at);
    next = advanceSession(next, id, index, at);
  }
  return next;
}

/** Opens a lesson's first words at one stage of the real learning flow, or returns null if the lesson has no such step. */
export function atLessonStage(
  snapshot: Snapshot,
  book: Book,
  lessonId: number,
  stage: LessonStage,
  id: string = crypto.randomUUID(),
  at = Date.now(),
): Snapshot | null {
  const lesson = book.catalog.lessons.find((item) => item.id === lessonId)!;
  const words = book.catalog.words.filter((word) => word.lesson === lessonId).slice(0, 5);
  const title = `Bài ${lesson.id} · ${lesson.title}`;
  let next = beginGroupedLearn(snapshot, book.catalog, words, title, id, at, true, clipLines(words));
  next = { ...next, session: { ...next.session!, returnTo: `/books/${book.id}/lessons/${lesson.id}` } };
  while (next.session!.phase === "learn") {
    const flow = next.session!.learnFlow!;
    if (flow.steps[flow.index].kind === stage) return next;
    next = advanceLearnFlow(next, id, flow.index, [], undefined, at);
  }
  return stage === "question" ? next : stage === "complete" ? finishCorrectly(next, at) : null;
}

const learnedCount = (snapshot: Snapshot) => countLearnedWords(snapshot.progress, (id) => Boolean(bookOfWord(id)));

/** One correct answer away from a cultivation realm. */
export function beforeRealm(
  settings: Snapshot["settings"],
  book: Book,
  realm: number,
  id: string = crypto.randomUUID(),
  at = Date.now(),
): Snapshot {
  const wanted = cultivationRealms[realm].words - 1;
  const snapshot = testSnapshot(settings, book, { learned: wanted, due: 0, streak: 3, introducedToday: 0 }, at);
  const word = wordsFrom(book)[learnedCount(snapshot)];
  const catalog: Catalog = (bookOfWord(word.id) ?? book).catalog;
  return beginSession(snapshot, catalog, [word], "learn", `Đột phá lên ${cultivationRealms[realm].name}`, id, at);
}

/** Today's daily challenge already answered, with one mistake. */
export function withDailyDone(snapshot: Snapshot, book: Book, kind: DailyKind, at = Date.now()): Snapshot {
  const day = dayKey(at, snapshot.settings.timezone);
  const events = book.catalog.words.slice(0, DAILY_SIZE).map((word, index): AnswerEvent => {
    const sessionId = `daily-${kind}-${day}-${index}`;
    return {
      id: `${sessionId}:0`,
      sessionId,
      wordId: learningItems(word)[0].id,
      at,
      day,
      correct: index > 0,
      assisted: false,
      mode: "practice",
    };
  });
  return { ...snapshot, events: [...snapshot.events, ...events] };
}

export const emptyTestSnapshot = (settings: Snapshot["settings"], book: Book): Snapshot => ({
  ...emptySnapshot(),
  settings: { ...settings, bookId: book.id },
});
