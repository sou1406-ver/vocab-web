import { repeatMissed } from "./practice-repeat";
import { isListeningKind, isTypedKind } from "./question-kinds";
import type {
  AnswerEvent,
  Catalog,
  Feedback,
  Question,
  SessionMode,
  Snapshot,
  StudySession,
  StudyHint,
  Word,
  WordProgress,
  RecognitionQuestion,
} from "./types";
import { shuffleSeeded } from "./random";
import { meaningsOverlap } from "./meanings";
import { distractorPool, type TestedProgress } from "./distractors";
import { coreItems, learningItems, studyWords } from "./lexicon";
import { captureStudyBaseline } from "./study-progress";
import { queueSenseRepair, schedulesAnswer } from "./sense-check";
import { openLesson, openPractice } from "./open-session";
import { countsForSchedule, missedLastDay, reschedule } from "./schedule";
import { planReviews, replaySkills } from "./skills";
import { answerContext, isContextQuestion, scoredAnswer } from "./context";
import { singleWordMatch } from "./word-match";
import {
  firstLearnSense,
  makeLearnFlow,
  nextLearnSense,
  type LearnFlowStep,
  typedQuestions,
  withoutWord,
  type LearnMaterial,
} from "./learn-flow";

import {
  eliminatedOptions,
  hintAllowance,
  hintKindFitsQuestion,
  hintLetterPositions,
  hintsRequireAssistance,
  nextHintPosition,
  studyHintPrice,
  type StudyHintPrice,
} from "./study-hints";

export { hintAllowance, nextHintPosition } from "./study-hints";
export const SCORING_VERSION = 6;

export const INTERVALS = [1, 3, 7, 14, 30, 60];
export const TIMEZONE = "Asia/Ho_Chi_Minh";
// Building a formatter is slow and the answer log asks for thousands of days, so keep one per time zone.
const dayFormats = new Map<string, Intl.DateTimeFormat>();
export function dayKey(at = Date.now(), timezone = TIMEZONE) {
  let format = dayFormats.get(timezone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dayFormats.set(timezone, format);
  }
  const parts = format.formatToParts(at);
  return ["year", "month", "day"].map((name) => parts.find((part) => part.type === name)?.value).join("-");
}
export function nextDue(at: number, days: number, timezone = TIMEZONE) {
  const date = new Date(dayKey(at, timezone) + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  const targetDay = date.toISOString().slice(0, 10);
  // Binary search local midnight, independent of OS timezone and DST offsets.
  let low = date.getTime() - 18 * 3_600_000;
  let high = date.getTime() + 18 * 3_600_000;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (dayKey(middle, timezone) < targetDay) low = middle;
    else high = middle;
  }
  return high;
}
export function emptySnapshot(): Snapshot {
  return {
    schemaVersion: 2,
    revision: 0,
    settings: { name: "", dailyNew: 10, timezone: TIMEZONE, theme: "light" },
    progress: {},
    events: [],
    session: null,
    history: [],
    customWords: [],
    imports: [],
    legacyArchives: [],
  };
}
/** `stable` comes from the two-skill rule (`isStable`); without it the legacy single box decides. */
export function statusOf(progress?: WordProgress, stable?: boolean) {
  if (!progress) return "Chưa học";
  if (!progress.tested) return "Đang học";
  return (stable ?? progress.box >= 5) ? "Nhớ ổn định" : "Đang ôn";
}
export function dueIds(snapshot: Snapshot, at = Date.now()) {
  const day = dayKey(at, snapshot.settings.timezone);
  return Object.entries(snapshot.progress)
    .filter(([, p]) => p.tested && p.dueAt <= at && p.reviewedDay !== day)
    .sort(([a, x], [b, y]) => x.dueAt - y.dueAt || a.localeCompare(b))
    .map(([id]) => id);
}
export function introducedToday(snapshot: Snapshot, at = Date.now()) {
  const day = dayKey(at, snapshot.settings.timezone);
  const firstDay = new Map<string, string>();
  for (const [id, progress] of Object.entries(snapshot.progress)) {
    const groupId = progress.groupWordId ?? id;
    const seen = firstDay.get(groupId);
    if (seen === undefined || progress.startedDay < seen) firstDay.set(groupId, progress.startedDay);
  }
  return [...firstDay.values()].filter((started) => started === day).length;
}
export const normalizeAnswer = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
export const questionAnswerText = (question: Question) =>
  question.kind === "build"
    ? (question.form ?? question.answer.map((part) => part.replace(/^-|-$/g, "")).join(""))
    : question.kind === "arrange"
      ? question.answer.join(" ")
      : question.answer;
export function applyStudyHint(
  snapshot: Snapshot,
  sessionId: string,
  index: number,
  hint: StudyHint,
  expectedPrice?: StudyHintPrice,
): Snapshot {
  const session = snapshot.session;
  if (!session || session.id !== sessionId || session.index !== index) return snapshot;
  const price = studyHintPrice(session, hint);
  if (!price || (expectedPrice && price !== expectedPrice)) return snapshot;
  const positions = hintLetterPositions(hint);
  const revealed = positions.length ? [...new Set([...(session.revealed ?? []), ...positions])] : session.revealed;
  return {
    ...snapshot,
    session: {
      ...session,
      ...(revealed ? { revealed } : {}),
      peeked: Boolean(session.peeked) || price === "assisted",
      hints: [...(session.hints ?? []), hint],
    },
  };
}

export function revealQuestionLetter(snapshot: Snapshot, sessionId: string, index: number): Snapshot {
  const session = snapshot.session;
  if (!session || session.id !== sessionId || session.index !== index || session.phase !== "question")
    throw new Error("Lượt học đã thay đổi. Hãy mở lại câu hiện tại.");
  if (!hintKindFitsQuestion("letter", session.questions[index].kind)) throw new Error("Câu này không dùng gợi ý chữ.");
  const next = nextHintPosition(session, index);
  return next < 0 ? snapshot : applyStudyHint(snapshot, sessionId, index, { kind: "letter", value: next });
}

export function makeQuestions(
  words: Word[],
  all: Word[],
  mode: SessionMode,
  sessionId = "preview",
  progress: TestedProgress = {},
): Question[] {
  return words.map((word, i) => {
    const kind = mode === "learn" ? i % 3 : (i % 2) + 1;
    if (kind === 1) {
      for (const { text } of word.examples) {
        const match = singleWordMatch(text, word.text);
        if (!match || /_{3,}/.test(text)) continue;
        return {
          wordId: word.id,
          kind: "cloze",
          prompt: `${text.slice(0, match.start)}________${text.slice(match.end)}`,
          answer: word.text,
          options: [],
        };
      }
    }
    if (kind !== 0) return { wordId: word.id, kind: "recall", prompt: word.meaning, answer: word.text, options: [] };
    const meanings = new Set([word.meaning]);
    const choices = [word.meaning];
    for (const candidate of distractorPool(word, all, progress, sessionId)) {
      if (!candidate.meaning.trim()) continue;
      if (candidate.text === word.text || meanings.has(candidate.meaning)) continue;
      if (meaningsOverlap(candidate.meaning, word.meaning)) continue;
      choices.push(candidate.meaning);
      meanings.add(candidate.meaning);
      if (choices.length === 4) break;
    }
    if (choices.length < 2)
      return { wordId: word.id, kind: "recall", prompt: word.meaning, answer: word.text, options: [] };
    return {
      wordId: word.id,
      kind: "meaning",
      prompt: word.text,
      answer: word.meaning,
      options: shuffleSeeded(choices, `${sessionId}:${word.id}:meaning`),
    };
  });
}
/** Clears the way for a new round: practice sets an open lesson aside, and an open practice round is closed. */
function makeRoom(snapshot: Snapshot, mode: SessionMode, at: number): Snapshot {
  const practice = openPractice(snapshot);
  const cleared = practice ? { ...finishSession(snapshot, false, at), session: null } : snapshot;
  const lesson = openLesson(cleared);
  if (!lesson) return cleared;
  if (mode !== "practice") throw new Error("Bạn còn một lượt đang học. Hãy tiếp tục hoặc kết thúc lượt đó trước.");
  return { ...cleared, session: null, parked: lesson };
}
/** Brings the lesson that was set aside back on screen, closing the practice round that took its place. */
export function resumeLesson(snapshot: Snapshot, at = Date.now()): Snapshot {
  const { parked, ...rest } = snapshot;
  if (!parked) return snapshot;
  return { ...(openPractice(rest) ? finishSession(rest, false, at) : rest), session: parked };
}
export function beginSession(
  snapshot: Snapshot,
  catalog: Catalog,
  words: Word[],
  mode: SessionMode,
  title: string,
  id: string,
  at = Date.now(),
): Snapshot {
  snapshot = makeRoom(snapshot, mode, at);
  if (!words.length) throw new Error("Chưa có từ phù hợp cho lượt này.");
  const session: StudySession = {
    progressBaseline: captureStudyBaseline(snapshot, [...catalog.words, ...snapshot.customWords, ...words]),
    id,
    title,
    mode,
    questions: makeQuestions(words, catalog.words, mode, id, snapshot.progress).flatMap((question, index) =>
      words[index].learningItems && mode !== "practice"
        ? makeSenseQuestions(
            words[index],
            mode === "learn" && index % 2 === 0 ? "recognition" : "recall",
            mode,
            snapshot,
            catalog.words,
            id,
            at,
          )
        : [question],
    ),
    contentVersion: catalog.version,
    index: 0,
    phase: mode === "learn" ? "learn" : "question",
    feedback: null,
    startedAt: at,
  };
  const next = { ...snapshot, session };
  return mode === "learn" ? introduce(next, words[0].id, at) : next;
}

export function beginGroupedLearn(
  snapshot: Snapshot,
  catalog: Catalog,
  words: Word[],
  title: string,
  id: string,
  at = Date.now(),
  material: LearnMaterial = {},
): Snapshot {
  snapshot = makeRoom(snapshot, "learn", at);
  if (!words.length) throw new Error("Chưa có từ phù hợp cho lượt này.");
  const selected = words.map((word) => nextLearnSense(word, snapshot));
  const typed = typedQuestions(selected, material);
  const questions: Question[] = selected.map((word, index) => ({
    ...typed[index],
    ...(word.lexeme && word.senseId
      ? {
          senseCheck: {
            wordId: word.groupWordId ?? word.id,
            lexemeId: word.lexeme.id,
            senseId: word.senseId,
            itemIds: [word.id],
            requiredItemIds: coreItems(word).map(({ id }) => id),
            role: "scheduled",
          },
        }
      : {}),
  }));
  if (!snapshot.settings.shortLearn) questions.push(...(material.extras ?? []));
  const flow = makeLearnFlow(selected, catalog.words.map(firstLearnSense), id, snapshot.settings.shortLearn, material);
  return {
    ...snapshot,
    session: {
      id,
      title,
      mode: "learn",
      questions,
      index: 0,
      phase: "learn",
      feedback: null,
      startedAt: at,
      contentVersion: catalog.version,
      progressBaseline: captureStudyBaseline(snapshot, [...catalog.words, ...snapshot.customWords, ...words]),
      learnFlow: { ...flow, index: pastGuesses(snapshot, flow.steps, 0) },
    },
  };
}

/** Guessing is optional: with it turned off, a round moves straight to the card. */
function pastGuesses({ settings }: Snapshot, steps: readonly LearnFlowStep[], index: number) {
  while (settings.skipGuess && steps[index]?.kind === "guess") index++;
  return index;
}

export function advanceLearnFlow(
  snapshot: Snapshot,
  id: string,
  index: number,
  missedIds: readonly string[] = [],
  guess?: string,
  at = Date.now(),
  known = false,
): Snapshot {
  const session = snapshot.session;
  const flow = session?.learnFlow;
  const step = flow?.steps[index];
  if (!session || session.id !== id || session.phase !== "learn" || !flow || flow.index !== index || !step)
    throw new Error("Lượt học đã thay đổi. Hãy tiếp tục từ vị trí mới nhất.");
  if (session.contextPrelude && !session.contextPrelude.read) throw new Error("Hãy đọc đoạn trước khi học từ.");
  const allowed = "items" in step ? step.items.map(({ wordId }) => wordId) : [step.wordId];
  const missed = [...new Set([...flow.missedIds, ...missedIds.filter((wordId) => allowed.includes(wordId))])];
  const skipping = known && (step.kind === "guess" || step.kind === "card");
  const steps = skipping ? withoutWord(flow, step.wordId).steps : flow.steps;
  const nextIndex = pastGuesses(snapshot, steps, index + 1);
  const finished = nextIndex === steps.length;
  const next =
    step.kind === "card" || skipping
      ? introduce(
          snapshot,
          (step as { wordId: string }).wordId,
          at,
          session.questions.find((question) => question.wordId === (step as { wordId: string }).wordId)?.senseCheck
            ?.wordId,
        )
      : snapshot;
  return {
    ...next,
    session: {
      ...session,
      phase: finished ? "question" : "learn",
      learnFlow: {
        steps,
        index: nextIndex,
        missedIds: missed,
        ...(!skipping && step.kind === "guess" && guess && step.choices.includes(guess) ? { guess } : {}),
      },
    },
  };
}
export function makeRecognitionQuestions(
  words: Word[],
  all: Word[],
  sessionId = "preview",
  progress: TestedProgress = {},
): RecognitionQuestion[] {
  return words.flatMap((word): RecognitionQuestion[] => {
    const related = new Set([word.text, ...word.synonyms, ...word.family.map((f) => f.text)].map(normalizeAnswer));
    const pool = distractorPool(word, all, progress, sessionId);
    const chosen = [word];
    const names = new Set([normalizeAnswer(word.text)]);
    const meanings = new Set([normalizeAnswer(word.meaning)]);
    for (const candidate of pool) {
      if (
        !candidate.meaning.trim() ||
        candidate.id === word.id ||
        related.has(normalizeAnswer(candidate.text)) ||
        names.has(normalizeAnswer(candidate.text)) ||
        meanings.has(normalizeAnswer(candidate.meaning))
      )
        continue;
      if (
        candidate.synonyms.map(normalizeAnswer).includes(normalizeAnswer(word.text)) ||
        candidate.family.some((f) => normalizeAnswer(f.text) === normalizeAnswer(word.text))
      )
        continue;
      if (chosen.some((other) => meaningsOverlap(candidate.meaning, other.meaning))) continue;
      chosen.push(candidate);
      names.add(normalizeAnswer(candidate.text));
      meanings.add(normalizeAnswer(candidate.meaning));
      if (chosen.length === 4) break;
    }
    if (chosen.length < 2) throw new Error("Chưa đủ đáp án khác nhau để luyện chọn từ. Hãy chọn bài khác.");
    return [
      {
        kind: "meaning",
        wordId: word.id,
        prompt: word.text,
        answer: word.meaning,
        options: shuffleSeeded(
          chosen.map((w) => w.meaning),
          `${sessionId}:${word.id}:meaning`,
        ),
      },
      {
        kind: "word-choice",
        wordId: word.id,
        prompt: word.meaning,
        answer: word.text,
        options: shuffleSeeded(
          chosen.map((w) => w.text),
          `${sessionId}:${word.id}:word-choice`,
        ),
      },
    ];
  });
}
// One question per word in its planned skill: recognition picks (meaning / word choice),
// recall types (cloze when the word appears in an example, else from the meaning). Kinds alternate for variety.
export function makeSkillQuestions(
  items: readonly { word: Word; skill: "recognition" | "recall" }[],
  all: Word[],
  sessionId: string,
  progress: TestedProgress = {},
): Question[] {
  return items.map(({ word, skill }, index) => {
    const typed = makeQuestions([word], all, "review", sessionId, progress)[0];
    const recall: Question =
      index % 2 === 1 && typed.kind === "cloze"
        ? { wordId: word.id, kind: "recall", prompt: word.meaning, answer: word.text, options: [] }
        : typed;
    if (skill === "recall") return recall;
    try {
      return makeRecognitionQuestions([word], all, sessionId, progress)[index % 2];
    } catch {
      return recall; // Too few distinct distractors: fall back to a typed question rather than a broken one.
    }
  });
}
export function beginSkillReview(
  snapshot: Snapshot,
  catalog: Catalog,
  items: readonly { word: Word; skill: "recognition" | "recall" }[],
  title: string,
  id: string,
  at = Date.now(),
  rotate = false,
): Snapshot {
  if (!items.length) throw new Error("Chưa có từ đến hạn ôn.");
  const next = beginSession(
    snapshot,
    catalog,
    items.map((item) => item.word),
    "review",
    title,
    id,
    at,
  );
  return {
    ...next,
    session: {
      ...next.session!,
      questions: items
        .filter(
          (item, index) =>
            items.findIndex(
              (candidate) =>
                (candidate.word.groupWordId ?? candidate.word.id) === (item.word.groupWordId ?? item.word.id),
            ) === index,
        )
        .flatMap((item, index) =>
          item.word.learningItems
            ? rotate
              ? rotateReviewSense(item, snapshot, catalog.words, id, at)
              : makeSenseQuestions(item.word, item.skill, "review", snapshot, catalog.words, id, at, item.word.id)
            : [makeSkillQuestions([item], catalog.words, `${id}:${index}`, snapshot.progress)[0]],
        ),
    },
  };
}

/** The common meanings, and any other one that was studied before it became "introduced only": it keeps its reviews. */
function reviewItems(word: Word, { progress }: Snapshot): Word[] {
  const core = new Set(coreItems(word).map(({ id }) => id));
  return learningItems(word).filter(({ id }) => core.has(id) || progress[id]);
}

function rotateReviewSense(
  item: { word: Word; skill: "recognition" | "recall" },
  snapshot: Snapshot,
  all: Word[],
  id: string,
  at: number,
): Question[] {
  const required = reviewItems(item.word, snapshot);
  const groupId = item.word.groupWordId ?? item.word.id;
  const last = snapshot.events
    .filter((event) => event.senseCheck?.wordId === groupId && event.mode !== "practice")
    .at(-1);
  const first = required.find((sense) => sense.id !== last?.wordId && !snapshot.progress[sense.id]?.tested);
  const { due } = planReviews(
    snapshot.progress,
    replaySkills(snapshot.events, snapshot.settings.timezone),
    required.map((sense) => sense.id),
    at,
    snapshot.settings.timezone,
  );
  const alternate = due.find((review) => review.wordId !== last?.wordId);
  const selected = first ?? required.find((sense) => sense.id === alternate?.wordId) ?? item.word;
  const skill = first ? "recognition" : (alternate?.skill ?? item.skill);
  const question = makeSkillQuestions([{ word: selected, skill }], all, id, snapshot.progress)[0];
  return [
    {
      ...question,
      ...(question.kind === "meaning"
        ? { prompt: `${selected.text}\n${selected.examples[0]?.text ?? selected.definition}` }
        : {}),
      senseCheck: {
        wordId: groupId,
        lexemeId: item.word.lexeme!.id,
        senseId: selected.senseId!,
        itemIds: [selected.id],
        requiredItemIds: required.map(({ id }) => id),
        role: "scheduled",
        ...(first ? { firstReview: true } : {}),
      },
    },
  ];
}

function makeSenseQuestions(
  word: Word,
  skill: "recognition" | "recall",
  mode: SessionMode,
  snapshot: Snapshot,
  all: Word[],
  id: string,
  at: number,
  scheduledItemId?: string,
): Question[] {
  const required = mode === "review" ? reviewItems(word, snapshot) : coreItems(word);
  const items = mode === "review" ? required.filter((item) => snapshot.progress[item.id]) : required;
  const skills = mode === "review" ? replaySkills(snapshot.events, snapshot.settings.timezone) : {};
  return items.map((item) => {
    const question = makeSkillQuestions([{ word: item, skill }], all, id, snapshot.progress)[0];
    return {
      ...question,
      ...(question.kind === "meaning" ? { prompt: `${item.text}\n${item.examples[0]?.text ?? item.definition}` } : {}),
      senseCheck: {
        wordId: word.groupWordId ?? word.id,
        lexemeId: word.lexeme!.id,
        senseId: item.senseId!,
        itemIds: items.map((w) => w.id),
        requiredItemIds: required.map((w) => w.id),
        role:
          mode === "review" &&
          ((item.id !== scheduledItemId &&
            (skills[item.id]?.[skill]?.dueAt ?? snapshot.progress[item.id].dueAt) > at) ||
            snapshot.progress[item.id].reviewedDay === dayKey(at, snapshot.settings.timezone) ||
            skills[item.id]?.[skill]?.reviewedDay === dayKey(at, snapshot.settings.timezone))
            ? ("diagnostic" as const)
            : ("scheduled" as const),
      },
    };
  });
}
export function beginExerciseSession(
  snapshot: Snapshot,
  catalog: Catalog,
  questions: Question[],
  title: string,
  id: string,
  at = Date.now(),
): Snapshot {
  const items = new Map(studyWords(catalog.words).map((w) => [w.id, w]));
  const words = questions.map((q) => items.get(q.wordId));
  if (words.some((word) => !word)) throw new Error("Bài tập có liên kết từ không hợp lệ.");
  const next = beginSession(snapshot, catalog, words as Word[], "practice", title, id, at);
  return { ...next, session: { ...next.session!, questions } };
}
function introduce(snapshot: Snapshot, wordId: string, at: number, groupWordId?: string): Snapshot {
  if (snapshot.progress[wordId]) return snapshot;
  const progress: WordProgress = {
    ...(groupWordId && groupWordId !== wordId ? { groupWordId } : {}),
    startedAt: at,
    startedDay: dayKey(at, snapshot.settings.timezone),
    box: 0,
    dueAt: 0,
    correct: 0,
    incorrect: 0,
    tested: false,
    policyVersion: 1,
  };
  return { ...snapshot, progress: { ...snapshot.progress, [wordId]: progress } };
}
export function answerQuestion(
  snapshot: Snapshot,
  sessionId: string,
  index: number,
  input: string | string[],
  assisted: boolean,
  at = Date.now(),
): Snapshot {
  const session = snapshot.session;
  if (!session || session.id !== sessionId || session.index !== index)
    throw new Error("Lượt học đã thay đổi ở cửa sổ khác. Hãy mở lại lượt hiện tại.");
  if (session.phase === "feedback" || session.phase === "complete") return snapshot;
  if (session.contextPrelude && !session.contextPrelude.read) throw new Error("Hãy đọc đoạn trước khi học từ.");
  if (session.phase !== "question") throw new Error("Hãy xem từ trước khi trả lời.");
  const id = `${sessionId}:${index}`;
  if (snapshot.events.some((event) => event.id === id)) return snapshot;
  const q = session.questions[index];
  if (isContextQuestion(q))
    return answerContext(snapshot, session, q, input, at, dayKey(at, snapshot.settings.timezone));
  if (typeof input === "string" && eliminatedOptions(session).includes(input)) return snapshot;
  const hintCount = session.revealed?.length ?? 0;
  const hintKinds = session.hints?.map(({ kind }) => kind) ?? [];
  if (q.kind === "match") throw new Error("Hãy trả lời trên bảng nối từ.");
  if (isListeningKind(q.kind) && session.mode !== "practice" && !session.learnFlow)
    throw new Error("Nghe chỉ dùng trong lượt luyện thêm.");
  if ((q.kind === "synonym-choice" || q.kind === "synonym-context") && session.mode !== "practice")
    throw new Error("Đồng nghĩa chỉ dùng trong lượt luyện thêm.");
  if (q.kind === "build" && session.mode !== "practice") throw new Error("Ghép từ chỉ dùng trong lượt luyện thêm.");
  if (q.kind === "arrange" && session.mode !== "practice")
    throw new Error("Sắp xếp câu chỉ dùng trong lượt luyện thêm.");
  const hintLimit = isTypedKind(q.kind) && typeof q.answer === "string" ? hintAllowance(q.answer) : 0;
  assisted = assisted || Boolean(session.peeked) || hintCount > hintLimit || hintsRequireAssistance(hintKinds);
  const correct =
    !assisted &&
    (q.kind === "build" || q.kind === "arrange"
      ? Array.isArray(input) &&
        input.length === q.answer.length &&
        input.every((part, position) => part === q.answer[position])
      : typeof input === "string" && normalizeAnswer(input) === normalizeAnswer(q.answer));
  const day = dayKey(at, snapshot.settings.timezone);
  const event: AnswerEvent = {
    ...(q.senseCheck ? { senseCheck: q.senseCheck } : {}),
    id,
    sessionId,
    wordId: q.wordId,
    at,
    day,
    correct,
    assisted,
    // Listening closes a lesson as extra practice: the word was already typed once in the same round.
    mode: q.todayRecap || isListeningKind(q.kind) ? "practice" : session.mode,
    questionId: id,
    questionKind: q.kind,
    contentVersion: session.contentVersion,
    ...("sourceId" in q && q.sourceId && q.sourceVersion
      ? { sourceQuestionId: q.sourceId, sourceVersion: q.sourceVersion }
      : {}),
    skill: "vocabulary",
    ...(q.kind === "synonym-choice" || q.kind === "synonym-context" ? { direction: q.direction ?? "synonym" } : {}),
    scoringVersion: SCORING_VERSION,
    hintKinds,
    hintCount,
    hintLimit,
  };
  const feedback: Feedback = {
    correct,
    assisted,
    answer: questionAnswerText(q),
    input: Array.isArray(input) ? input.join(q.kind === "arrange" ? " " : " + ") : input,
    ...(q.kind === "build" || q.kind === "arrange" ? { selectedParts: Array.isArray(input) ? [...input] : [] } : {}),
  };
  const previous = snapshot.progress[q.wordId];
  const p: WordProgress = previous ?? {
    ...(q.senseCheck && q.senseCheck.wordId !== q.wordId ? { groupWordId: q.senseCheck.wordId } : {}),
    startedAt: at,
    startedDay: day,
    box: 0,
    dueAt: 0,
    correct: 0,
    incorrect: 0,
    tested: false,
    policyVersion: 1,
  };
  const nextProgress = { ...p, correct: p.correct + Number(correct), incorrect: p.incorrect + Number(!correct) };
  if ((event.mode === "learn" || (event.mode === "review" && event.senseCheck?.firstReview)) && !p.tested) {
    nextProgress.tested = true;
    nextProgress.box = 1;
    nextProgress.dueAt = nextDue(at, 1, snapshot.settings.timezone);
    if (event.mode === "review") nextProgress.reviewedDay = day;
  } else if (event.mode !== "learn" && p.tested && countsForSchedule(event)) {
    const missedBefore = !correct && missedLastDay(snapshot.events, event);
    Object.assign(nextProgress, reschedule(p, event, missedBefore, at, snapshot.settings.timezone));
  }
  const progress =
    !schedulesAnswer(event) || (event.mode === "practice" && !previous)
      ? snapshot.progress
      : { ...snapshot.progress, [q.wordId]: nextProgress };
  const events = [...snapshot.events, event];
  return {
    ...snapshot,
    progress,
    events,
    session: session.learnFlow
      ? repeatMissed({ ...session, phase: "feedback", feedback })
      : repeatMissed(queueSenseRepair({ ...session, phase: "feedback", feedback }, events)),
  };
}
export function advanceSession(
  snapshot: Snapshot,
  sessionId: string,
  expectedIndex: number,
  at = Date.now(),
): Snapshot {
  const session = snapshot.session;
  if (!session || session.id !== sessionId || session.index !== expectedIndex)
    throw new Error("Lượt học đã thay đổi. Hãy tiếp tục từ vị trí mới nhất.");
  if (session.contextPrelude && !session.contextPrelude.read)
    return { ...snapshot, session: { ...session, contextPrelude: { ...session.contextPrelude, read: true } } };
  if (session.phase === "learn")
    return session.learnFlow ? snapshot : { ...snapshot, session: { ...session, phase: "question" } };
  if (session.phase !== "feedback") return snapshot;
  const nextIndex = session.index + (session.questions[session.index].kind === "match" ? 6 : 1);
  if (nextIndex >= session.questions.length) return finishSession(snapshot, true, at);
  const nextQuestion = session.questions[nextIndex];
  const wordId = nextQuestion.wordId;
  const newCard =
    session.mode === "learn" && !session.learnFlow && !isContextQuestion(nextQuestion) && !nextQuestion.todayRecap;
  const next: Snapshot = {
    ...snapshot,
    session: {
      ...session,
      index: nextIndex,
      phase: newCard || (nextQuestion.senseCheck?.role === "repair" && !session.learnFlow) ? "learn" : "question",
      feedback: null,
      peeked: false,
      revealed: [],
      hints: [],
    },
  };
  return newCard ? introduce(next, wordId, at, nextQuestion.senseCheck?.wordId) : next;
}
export function finishSession(snapshot: Snapshot, finished: boolean, at = Date.now()): Snapshot {
  const session = snapshot.session;
  if (!session || session.phase === "complete") return snapshot;
  const answers = snapshot.events.filter((event) => event.sessionId === session.id && scoredAnswer(event));
  return {
    ...snapshot,
    session: { ...session, phase: "complete", finishedAt: at },
    history: [
      ...snapshot.history.filter((item) => item.id !== session.id),
      {
        id: session.id,
        title: session.title,
        mode: session.mode,
        at,
        correct: answers.filter((a) => a.correct).length,
        total: answers.length,
        finished,
      },
    ],
  };
}
