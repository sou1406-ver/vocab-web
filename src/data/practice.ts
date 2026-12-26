import { isStable, replaySkills } from "../domain/skills";
import { makeQuestions, makeRecognitionQuestions } from "../domain/learning";
import { questionKey } from "../domain/practice-repeat";
import { shuffleSeeded } from "../domain/random";
import type { AnswerEvent, ClozeChoiceQuestion, Question, Snapshot, Word } from "../domain/types";
import { makeBuildQuestions } from "./build";
import type { Book } from "./catalog";
import { makeCatalogClozeQuestions, makeWordFormQuestions } from "./cloze";
import { makeListeningQuestions } from "./listening";
import { matchGroup } from "./match";
import { ownPart5 } from "./part5";
import { writingQuestions } from "./passages";
import { makeArrangeQuestions, makeListenClozeQuestions } from "./sentences";
import { easySynonym, makeSynonymQuestions } from "./synonyms";
import { makeVerbFormQuestions, verbForms } from "./verb-forms";

export const practiceGroups = [
  {
    title: "Đề TOEIC",
    formats: [["part-5", "Part 5"]],
  },
  {
    title: "Nhớ nghĩa",
    formats: [
      ["recognition", "Chọn nghĩa, chọn từ"],
      ["typing", "Gõ từ"],
      ["match", "Nối từ với nghĩa"],
      ["synonyms", "Đồng nghĩa"],
    ],
  },
  {
    title: "Dạng từ và câu",
    formats: [
      ["cloze-choice", "Chọn từ điền câu"],
      ["verb-form", "Chia động từ"],
      ["word-form", "Dạng từ"],
      ["build", "Ghép từ"],
      ["arrange", "Sắp xếp câu"],
      ["writing", "Đặt câu"],
    ],
  },
  {
    title: "Nghe",
    formats: [
      ["listen-choice", "Nghe chọn từ"],
      ["listen-meaning", "Nghe chọn nghĩa"],
      ["listen-cloze", "Nghe câu, điền từ"],
      ["listen-type", "Nghe gõ từ"],
    ],
  },
] as const;
export type PracticeFormat = (typeof practiceGroups)[number]["formats"][number][0];

export const practiceTitles = new Map<PracticeFormat, string>(
  practiceGroups.flatMap(({ formats }) => formats.map(([id, title]) => [id, title] as const)),
);
/** The name of a round where the learner chose the kinds. */
export const roundTitle = (formats: readonly PracticeFormat[]) =>
  formats.length === 1 ? practiceTitles.get(formats[0])! : `${formats.length} dạng`;
export const isListeningFormat = (format: PracticeFormat) => format.startsWith("listen-");
/** The usual mix. Match boards and writing take the whole screen and Part 5 is exam work: those are for choosing. */
const mixed: readonly PracticeFormat[] = [
  "recognition",
  "arrange",
  "listen-cloze",
  "cloze-choice",
  "typing",
  "listen-meaning",
  "verb-form",
  "synonyms",
  "listen-type",
  "word-form",
  "listen-choice",
  "build",
];
const authoredFormats: readonly PracticeFormat[] = ["part-5", "cloze-choice", "word-form"];
const MATCH_SIZE = 6;
const MAX_PACKS = 10;

type Level = "missed" | "met" | "known";

/** Where each answered word stands: missed last time, still being learned, or known (30-day step in the schedule). */
export function wordLevels({ events, progress, settings }: Pick<Snapshot, "events" | "progress" | "settings">) {
  const skills = replaySkills(events, settings.timezone);
  const last = new Map<string, AnswerEvent>();
  for (const event of events)
    if (event.questionKind !== "write-sentence" && event.at >= (last.get(event.wordId)?.at ?? 0))
      last.set(event.wordId, event);
  const levels = new Map<string, Level>();
  for (const [id, entry] of Object.entries(progress))
    if (entry.tested) levels.set(id, isStable(skills[id], entry.box) ? "known" : "met");
  for (const [id, { correct }] of last) {
    if (!correct) levels.set(id, "missed");
    else if (!levels.has(id)) levels.set(id, "met");
  }
  return levels;
}

/** Shares of a round. A group with words never met leaves more room for those. */
const REVIEW_SHARES = { missed: 0.6, due: 0.25 };
const NEW_WORD_SHARES = { missed: 0.4, due: 0.2 };

/**
 * The words of one round: words missed last time first, then words due for review, then the others. A share that lacks
 * words is filled from the other groups, so no word has to come twice while there are others left.
 */
export function pickWords(words: readonly Word[], snapshot: Snapshot, count: number, seed: string, now: number) {
  const levels = wordLevels(snapshot);
  const groups = { missed: [] as Word[], due: [] as Word[], rest: [] as Word[], known: [] as Word[] };
  for (const word of shuffleSeeded(words, `${seed}:pick`)) {
    const level = levels.get(word.id);
    const entry = snapshot.progress[word.id];
    const due = entry?.tested && entry.dueAt <= now;
    groups[level === "missed" ? "missed" : due ? "due" : level === "known" ? "known" : "rest"].push(word);
  }
  const shares = words.some(({ id }) => !levels.has(id)) ? NEW_WORD_SHARES : REVIEW_SHARES;
  const missed = Math.round(count * shares.missed);
  const due = Math.round(count * shares.due);
  const others = [...groups.rest, ...groups.known];
  const left = Math.max(0, count - missed - due);
  const picked = [...groups.missed.slice(0, missed), ...groups.due.slice(0, due), ...others.slice(0, left)];
  return [...new Set([...picked, ...groups.rest, ...groups.due, ...groups.missed, ...groups.known])].slice(0, count);
}

/** Lessons whose written exercises this round needs, a few at a time so a large word set stays quick to open. */
export function packLessons(formats: readonly PracticeFormat[], words: readonly Word[], seed: string) {
  if (formats.length && !formats.some((format) => authoredFormats.includes(format))) return [];
  return shuffleSeeded([...new Set(words.map((word) => word.lesson))], `${seed}:packs`).slice(0, MAX_PACKS);
}

interface PracticeRequest {
  /** Kinds the learner chose; none means the usual mix. A match board is a round of its own. */
  formats: readonly PracticeFormat[];
  words: readonly Word[];
  /** Asked only when the words above have too few questions of the chosen kinds. */
  spare?: readonly Word[];
  book: Book;
  packs: readonly ClozeChoiceQuestion[];
  count: number;
  seed: string;
  progress: Snapshot["progress"];
  levels?: ReadonlyMap<string, Level>;
  canListen: boolean;
}

function questionsFor(
  format: PracticeFormat,
  { words, book, packs, count, seed, progress }: PracticeRequest,
): Question[] {
  const { catalog } = book;
  const all = catalog.words;
  const list = [...words];
  const ids = new Set(list.map(({ id }) => id));
  const authored = (kind: ClozeChoiceQuestion["kind"]) =>
    shuffleSeeded(
      packs.filter((question) => question.kind === kind && ids.has(question.wordId)),
      `${seed}:${kind}`,
    );
  switch (format) {
    case "part-5":
      return shuffleSeeded(
        [
          ...ownPart5.flatMap(({ question }) => (ids.has(question.wordId) ? [question] : [])),
          ...authored("word-form-choice"),
        ],
        `${seed}:part-5`,
      ).map((question) => ({ ...question, options: shuffleSeeded(question.options, `${seed}:${question.sourceId}`) }));
    case "recognition": {
      // Two questions exist per word; each round asks one of them.
      const pairs = makeRecognitionQuestions(list.slice(0, count), all, seed, progress);
      return pairs.filter((_, index) => index % 4 === 0 || index % 4 === 3);
    }
    case "typing":
      return makeQuestions(list, all, "practice", seed, progress).filter(
        ({ kind }) => kind === "recall" || kind === "cloze",
      );
    case "match": {
      const boards: Question[] = [];
      let rest = list;
      while (boards.length < count) {
        const board = matchGroup(rest, catalog.version, `practice-${boards.length}`, {}, seed);
        if (!board.length) break;
        const used = new Set(board.map(({ wordId }) => wordId));
        rest = rest.filter(({ id }) => !used.has(id));
        boards.push(...board);
      }
      return boards;
    }
    case "synonyms":
      return makeSynonymQuestions(list, all, seed, progress);
    case "cloze-choice":
      // Working out wrong choices is the slow part, and a round never needs more than this many to pick from.
      return makeCatalogClozeQuestions(authored("cloze-choice").slice(0, count * 2), catalog, seed, progress);
    case "word-form": {
      const source = authored("word-form-choice");
      const half = Math.ceil(source.length / 2);
      return shuffleSeeded([...source.slice(0, half), ...makeWordFormQuestions(source.slice(half), all)], seed);
    }
    case "verb-form":
      return makeVerbFormQuestions(list, book, seed);
    case "build":
      return shuffleSeeded(makeBuildQuestions(list, seed), `${seed}:build`);
    case "arrange":
      return makeArrangeQuestions(list, catalog, seed);
    case "writing":
      return writingQuestions(book, list.slice(0, count));
    case "listen-choice":
    case "listen-type":
    case "listen-meaning":
      return makeListeningQuestions(list.slice(0, count), catalog, format, seed, progress);
    case "listen-cloze":
      return makeListenClozeQuestions(list, catalog, seed);
  }
}

/** One practice round: shuffled words, no repeated question, and several kinds take turns. */
export function makePractice(request: PracticeRequest): Question[] {
  const { formats, count, seed } = request;
  const words = shuffleSeeded(request.words, `${seed}:words`);
  const first = new Set(words.map(({ id }) => id));
  const spare = (request.spare ?? []).filter(({ id }) => !first.has(id));
  if (formats.length === 1) {
    const [format] = formats;
    const limit = format === "match" ? Math.max(MATCH_SIZE, Math.floor(count / MATCH_SIZE) * MATCH_SIZE) : count;
    // A board needs six words that fit together, so it is drawn from everything at once.
    if (format === "match")
      return questionsFor(format, { ...request, words: [...words, ...spare], count: limit }).slice(0, limit);
    const questions = questionsFor(format, { ...request, words, count: limit }).slice(0, limit);
    if (questions.length === limit || !spare.length) return questions;
    return [...questions, ...questionsFor(format, { ...request, words: spare, count: limit })].slice(0, limit);
  }
  // Writing takes the longest, so it closes the round and the other kinds keep taking turns before it.
  const share = Math.max(1, Math.round(count / Math.max(1, formats.length)));
  const writing = formats.includes("writing") ? questionsFor("writing", { ...request, words, count: share }) : [];
  const turns = formats.filter((format) => format !== "writing");
  return [...mixedRound({ ...request, formats: turns, words, spare, count: count - writing.length }), ...writing];
}

// Picking an option counts double, so a round asks for about twice as many typed or built answers.
const choosing: readonly PracticeFormat[] = [
  "recognition",
  "cloze-choice",
  "synonyms",
  "listen-meaning",
  "listen-choice",
  "part-5",
];

/** Every word once, in changing kinds. A new word is never typed from memory or put in order. */
function mixedRound(request: PracticeRequest): Question[] {
  const { formats, words, spare = [], count, seed, levels, canListen } = request;
  const pools = (formats.length ? formats : mixed)
    .filter((format) => canListen || !isListeningFormat(format))
    .map((format) => ({
      format,
      used: 0,
      cost: choosing.includes(format) ? 2 : 1,
      questions: questionsFor(format, { ...request, words: [...words, ...spare], count: words.length + spare.length }),
    }));
  const asked = new Set<string>();
  // Typing from the meaning needs a word met before, and ordering a whole sentence one that was last answered right.
  const tooHard = (format: PracticeFormat, { id }: Word) => {
    const level = levels?.get(id);
    return format === "typing" ? !level : format === "arrange" && (!level || level === "missed");
  };
  // The kind asked least so far that still has a new question for this word, so the kinds keep changing.
  const ask = (word: Word, first: boolean) => {
    for (const pool of [...pools].sort((a, b) => a.used - b.used)) {
      if (!formats.length && (first || pool.format === "arrange") && tooHard(pool.format, word)) continue;
      const question = pool.questions.find((item) => item.wordId === word.id && !asked.has(questionKey(item)));
      if (!question) continue;
      pool.used += pool.cost;
      asked.add(questionKey(question));
      return [question];
    }
    return [];
  };
  const chosen = words.slice(0, count).flatMap((word) => ask(word, true));
  for (const word of spare) if (chosen.length < count) chosen.push(...ask(word, true));
  // A small set runs out of words first: go round again with whatever has not been asked.
  for (let turn = 0, moved = true; moved && chosen.length < count; turn++) {
    const more = shuffleSeeded(words, `${seed}:again:${turn}`).flatMap((word) => ask(word, false));
    moved = more.length > 0;
    chosen.push(...more);
  }
  return chosen.slice(0, count);
}

/** Whether the chosen words have anything to ask in this format; cheap enough to run while choosing. */
export function hasPractice(format: PracticeFormat, words: readonly Word[], book: Book) {
  if (!words.length) return false;
  const lessons = new Set(words.map((word) => word.lesson));
  const authored = (kind: ClozeChoiceQuestion["kind"]) =>
    book.exercises.lessons.some((entry) => lessons.has(entry.lessonId) && entry.kinds[kind] > 0);
  switch (format) {
    case "part-5": {
      const ids = new Set(words.map(({ id }) => id));
      return authored("word-form-choice") || ownPart5.some(({ question }) => ids.has(question.wordId));
    }
    case "cloze-choice":
      return authored("cloze-choice");
    case "word-form":
      return authored("word-form-choice");
    case "verb-form": {
      const ids = new Set(verbForms(book.id).map(({ wordId }) => wordId));
      return words.some(({ id }) => ids.has(id));
    }
    case "synonyms":
      return words.some(({ id }) => easySynonym(id));
    case "build":
      return makeBuildQuestions(words, "preview").length > 0;
    case "match":
      return words.length >= MATCH_SIZE;
    default:
      return true;
  }
}
