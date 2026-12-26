import { makeQuestions, makeRecognitionQuestions } from "../domain/learning";
import { questionKey } from "../domain/practice-repeat";
import { shuffleSeeded } from "../domain/random";
import type { ClozeChoiceQuestion, Question, Snapshot, Word } from "../domain/types";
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
/**
 * One turn of a mixed round: mostly typing and building sentences, with choosing as a warm-up.
 * Match boards, word building and writing stay separate choices.
 */
const mixed: readonly PracticeFormat[] = [
  "recognition",
  "typing",
  "verb-form",
  "cloze-choice",
  "arrange",
  "listen-cloze",
  "word-form",
  "typing",
  "synonyms",
  "listen-type",
];
const authoredFormats: readonly PracticeChoice[] = ["mix", "cloze-choice", "word-form"];
const MATCH_SIZE = 6;
const MAX_PACKS = 6;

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
  const { format, count, seed, canListen } = request;
  const words = shuffleSeeded(request.words, `${seed}:words`);
  if (format !== "mix") {
    const limit = format === "match" ? Math.max(MATCH_SIZE, Math.floor(count / MATCH_SIZE) * MATCH_SIZE) : count;
    return questionsFor(format, { ...request, words, count: limit }).slice(0, limit);
  }
  const queues = mixed
    .filter((item) => canListen || !isListeningFormat(item))
    .map((item, turn) => questionsFor(item, { ...request, words: shuffleSeeded(words, `${seed}:${turn}`) }));
  const chosen: Question[] = [];
  const used = new Map<string, number>();
  const asked = new Set<string>();
  // First round of picks uses each word once; later ones may bring a word back in another kind.
  for (let repeat = 0; chosen.length < count && repeat <= queues.length; repeat++)
    for (let moved = true; moved && chosen.length < count; ) {
      moved = false;
      for (const queue of queues) {
        const index = queue.findIndex(
          (question) => (used.get(question.wordId) ?? 0) <= repeat && !asked.has(questionKey(question)),
        );
        if (index < 0) continue;
        const [question] = queue.splice(index, 1);
        used.set(question.wordId, (used.get(question.wordId) ?? 0) + 1);
        asked.add(questionKey(question));
        chosen.push(question);
        moved = true;
        if (chosen.length === count) break;
      }
    }
  return chosen;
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
