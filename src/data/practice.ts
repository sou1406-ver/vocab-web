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
import { writingQuestions } from "./passages";
import { makeArrangeQuestions, makeListenClozeQuestions } from "./sentences";
import { makeSynonymQuestions } from "./synonyms";
import { makeVerbFormQuestions, verbForms } from "./verb-forms";

export const practiceGroups = [
  {
    title: "Nhớ nghĩa",
    formats: [
      ["recognition", "Chọn nghĩa, chọn từ"],
      ["typing", "Gõ từ"],
      ["match", "Nối từ với nghĩa"],
      ["synonyms", "Đồng nghĩa, trái nghĩa"],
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
export type PracticeChoice = PracticeFormat | "mix";

export const practiceTitles = new Map<PracticeChoice, string>([
  ["mix", "Trộn nhiều dạng"],
  ...practiceGroups.flatMap(({ formats }) => formats.map(([id, title]) => [id, title] as const)),
]);
export const isListeningFormat = (format: PracticeChoice) => format.startsWith("listen-");
/** Kinds of the practice flow. Match boards and writing take the whole screen, so they stay separate choices. */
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
const authoredFormats: readonly PracticeChoice[] = ["mix", "cloze-choice", "word-form"];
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

/**
 * The words of one round. Words missed last time come back first, up to two in five so new words still turn up; words
 * already known are used only when nothing else is left.
 */
export function pickWords(words: readonly Word[], snapshot: Snapshot, count: number, seed: string) {
  const levels = wordLevels(snapshot);
  const shuffled = shuffleSeeded(words, `${seed}:pick`);
  const missed = shuffled.filter(({ id }) => levels.get(id) === "missed");
  const known = shuffled.filter(({ id }) => levels.get(id) === "known");
  const rest = shuffled.filter(({ id }) => levels.get(id) !== "missed" && levels.get(id) !== "known");
  const returning = Math.ceil(count * 0.4);
  return [...missed.slice(0, returning), ...rest, ...missed.slice(returning), ...known].slice(0, count);
}

/** Lessons whose written exercises this round needs, a few at a time so a large word set stays quick to open. */
export function packLessons(format: PracticeChoice, words: readonly Word[], seed: string) {
  if (!authoredFormats.includes(format)) return [];
  return shuffleSeeded([...new Set(words.map((word) => word.lesson))], `${seed}:packs`).slice(0, MAX_PACKS);
}

interface PracticeRequest {
  format: PracticeChoice;
  words: readonly Word[];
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
      return shuffleSeeded(
        (["synonym-choice", "synonym-context"] as const).flatMap((kind) =>
          makeSynonymQuestions(list, all, kind, seed, progress),
        ),
        `${seed}:synonyms`,
      );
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

/** One practice round: shuffled words, no repeated question, and in a mix the kinds take turns. */
export function makePractice(request: PracticeRequest): Question[] {
  const { format, count, seed } = request;
  const words = shuffleSeeded(request.words, `${seed}:words`);
  if (format !== "mix") {
    const limit = format === "match" ? Math.max(MATCH_SIZE, Math.floor(count / MATCH_SIZE) * MATCH_SIZE) : count;
    return questionsFor(format, { ...request, words, count: limit }).slice(0, limit);
  }
  return mixedRound({ ...request, words });
}

// Picking an option counts double, so a round asks for about twice as many typed or built answers.
const choosing: readonly PracticeFormat[] = [
  "recognition",
  "cloze-choice",
  "synonyms",
  "listen-meaning",
  "listen-choice",
];

/** Every word once, in changing kinds. A new word is never asked from memory alone; a missed one returns by itself. */
function mixedRound(request: PracticeRequest): Question[] {
  const { words, count, seed, levels, canListen } = request;
  const pools = mixed
    .filter((format) => canListen || !isListeningFormat(format))
    .map((format) => ({
      format,
      used: 0,
      cost: choosing.includes(format) ? 2 : 1,
      questions: questionsFor(format, { ...request, count: words.length }),
    }));
  const asked = new Set<string>();
  // The kind asked least so far that still has a new question for this word, so the kinds keep changing.
  const ask = (word: Word, first: boolean) => {
    for (const pool of [...pools].sort((a, b) => a.used - b.used)) {
      if (first && pool.format === "typing" && !levels?.has(word.id)) continue;
      const question = pool.questions.find((item) => item.wordId === word.id && !asked.has(questionKey(item)));
      if (!question) continue;
      pool.used += pool.cost;
      asked.add(questionKey(question));
      return [question];
    }
    return [];
  };
  const chosen = words.slice(0, count).flatMap((word) => ask(word, true));
  // A small set runs out of words first: go round again with whatever has not been asked.
  for (let turn = 0, moved = true; moved && chosen.length < count; turn++) {
    const more = shuffleSeeded(words, `${seed}:again:${turn}`).flatMap((word) => ask(word, false));
    moved = more.length > 0;
    chosen.push(...more);
  }
  return chosen.slice(0, count);
}

/** Whether the chosen words have anything to ask in this format; cheap enough to run while choosing. */
export function hasPractice(format: PracticeChoice, words: readonly Word[], book: Book) {
  if (!words.length) return false;
  const lessons = new Set(words.map((word) => word.lesson));
  const authored = (kind: ClozeChoiceQuestion["kind"]) =>
    book.exercises.lessons.some((entry) => lessons.has(entry.lessonId) && entry.kinds[kind] > 0);
  switch (format) {
    case "cloze-choice":
      return authored("cloze-choice");
    case "word-form":
      return authored("word-form-choice");
    case "verb-form": {
      const ids = new Set(verbForms(book.id).map(({ wordId }) => wordId));
      return words.some(({ id }) => ids.has(id));
    }
    case "synonyms":
      return words.some((word) => word.synonyms.length > 0);
    case "build":
      return makeBuildQuestions(words, "preview").length > 0;
    case "match":
      return words.length >= MATCH_SIZE;
    default:
      return true;
  }
}
