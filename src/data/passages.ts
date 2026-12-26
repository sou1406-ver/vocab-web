import { shuffleSeeded } from "../domain/random";
import pilot1 from "../../content/books/toeic-600/passages/1.json";
import pilot19 from "../../content/books/toeic-600/passages/19.json";
import beginnerWriting from "../../content/books/mat-goc/writing.json";
import toeicWriting from "../../content/books/toeic-600/writing.json";
import { validatePassage } from "../../scripts/lib/passage-content.mjs";
import { familyForms } from "../../scripts/lib/word-forms.mjs";
import { appliedEdits, fingerprint } from "./content-edits";
import { bookOfWord, type Book } from "./catalog";
import { learningItems, studyWords } from "../domain/lexicon";
import {
  containsForm,
  isContextQuestion,
  validContextQuestion,
  type ContextQuestion,
  type ContextText,
} from "../domain/context";
import { replaySkills } from "../domain/skills";
import type { Question, Snapshot, Word } from "../domain/types";

interface AuthoredQuestion {
  id: string;
  wordId?: string;
  prompt: string;
  answer: string;
  options: string[];
  pattern?: string;
}
interface WritingPrompt {
  wordId: string;
  prompt: string;
  models: string[];
}
export interface Passage {
  id: string;
  bookId: string;
  lessonId: number;
  version: string;
  status: "draft" | "reviewed";
  title: string;
  text: string;
  targets: { wordId: string; senseId?: string; forms: string[]; models: string[] }[];
  questions: AuthoredQuestion[];
  clozes: AuthoredQuestion[];
  collocations: AuthoredQuestion[];
  responses: AuthoredQuestion[];
  listening: { script: string; questions: AuthoredQuestion[] };
}
export const bundledPassages = [pilot1, pilot19] as Passage[];
export function validPassage(value: unknown, book: Book): value is Passage {
  try {
    validatePassage(value, book.catalog.words);
    return (value as Passage).bookId === book.id;
  } catch {
    return false;
  }
}
export function passageFor(book: Book, lessonId: number, includeDraft = false): Passage | undefined {
  const edit = appliedEdits().find(
    (item) => item.bookId === book.id && item.kind === "exercise" && item.target === `context:${book.id}:${lessonId}`,
  );
  if (edit?.hidden) return;
  const passage = edit?.data ?? bundledPassages.find((item) => item.bookId === book.id && item.lessonId === lessonId);
  if (validPassage(passage, book) && (includeDraft || passage.status === "reviewed")) return passage;
}
function resolvedTargets(passage: Passage, book: Book) {
  return passage.targets.map((target) => {
    const word = book.catalog.words.find((item) => item.id === target.wordId)!;
    return { ...target, wordId: learningItems(word).find((item) => item.senseId === target.senseId)?.id ?? word.id };
  });
}
export function contextText(passage: Passage, book: Book): ContextText {
  return {
    passageId: passage.id,
    version: `${passage.version}:${fingerprint(passage)}`,
    title: passage.title,
    body: passage.text,
    targets: resolvedTargets(passage, book).map(({ wordId, forms }) => ({ wordId, forms })),
  };
}
export function contextQuestions(passage: Passage, book: Book): ContextQuestion[] {
  const context = contextText(passage, book),
    targets = resolvedTargets(passage, book);
  const wordId = (id?: string) =>
    targets[passage.targets.findIndex((target) => target.wordId === id)]?.wordId ?? targets[0].wordId;
  const questions = (kind: ContextQuestion["kind"], list: AuthoredQuestion[]) =>
    list.map(
      (q): ContextQuestion => ({
        kind,
        wordId: wordId(q.wordId),
        prompt: q.prompt,
        answer: q.answer,
        options: q.options,
        context: { ...context, ...(kind === "listen-question" ? { body: passage.listening.script } : {}) },
      }),
    );
  return [
    ...questions("email-cloze", passage.clozes),
    ...questions("passage-question", passage.questions),
    ...questions("collocation", passage.collocations),
    ...questions("response-choice", passage.responses),
    ...questions("listen-question", passage.listening.questions),
    ...targets.map(
      (target): ContextQuestion => ({
        kind: "write-sentence",
        wordId: target.wordId,
        prompt: `Viết một câu có “${target.forms[0]}”.`,
        answer: target.forms[0],
        options: [],
        context: { ...context, models: target.models },
      }),
    ),
  ];
}

const writingByWord = new Map(
  [...toeicWriting, ...beginnerWriting].map((item): [string, WritingPrompt] => [item.wordId, item]),
);

// The learner's own sentence is checked only for using the word (or a form of it), then compared with two samples.
function writingQuestion(book: Book, word: Word, lessonWords: readonly Word[]): ContextQuestion | undefined {
  const id = word.groupWordId ?? word.id;
  const authored = writingByWord.get(id);
  const forms = [...new Set([word.text.toLowerCase(), ...familyForms(word)])].slice(0, 12);
  const direct = [
    ...(authored?.models ?? []),
    ...word.examples.map(({ text }) => text).filter((text) => text.trim() && text.length <= 500),
  ];
  const matches =
    direct.length >= 2
      ? []
      : book.catalog.words.flatMap(({ examples }) =>
          examples.map(({ text }) => text).filter((text) => text.length <= 500 && containsForm(text, forms)),
        );
  const models = [...new Set([...direct, ...matches])].slice(0, 2);
  const question: ContextQuestion = {
    kind: "write-sentence",
    wordId: word.id,
    prompt: authored ? `${authored.prompt} Dùng “${word.text}”.` : `Viết một câu có “${word.text}”.`,
    answer: word.text,
    options: [],
    context: {
      passageId: `quick-sentence:${word.id}`,
      version: book.catalog.version,
      title: `Đặt câu · ${word.text}`,
      body: models.join(" "),
      targets: [
        { wordId: word.id, forms },
        ...lessonWords
          .filter((item) => item.id !== id)
          .slice(0, 3)
          .map((item) => ({ wordId: item.id, forms: [item.text] })),
      ],
      models,
    },
  };
  return validContextQuestion(question) ? question : undefined;
}

/** One sentence for each word, whether or not it has been tested yet. */
export const writingQuestions = (book: Book, words: readonly Word[]) =>
  words.flatMap(
    (word) =>
      writingQuestion(
        book,
        word,
        book.catalog.words.filter(({ lesson }) => lesson === word.lesson),
      ) ?? [],
  );

// Quick writing can use authored book examples while a passage is still in draft.
export function quickWritingQuestions(
  book: Book,
  progress: Snapshot["progress"],
  limit: number,
  seed = "",
): ContextQuestion[] {
  const lessons = new Map<number, Word[]>();
  for (const word of book.catalog.words) {
    const words = lessons.get(word.lesson) ?? [];
    words.push(word);
    lessons.set(word.lesson, words);
  }
  const questions: ContextQuestion[] = [];
  // A seed starts from another learned lesson each round, so the same first words do not come back.
  const order = seed ? shuffleSeeded([...lessons], `${seed}:writing`) : [...lessons];
  for (const [lesson, words] of order) {
    const learned = words.flatMap((word) =>
      learningItems(word).filter(({ id }, index) => progress[id]?.tested || (index === 0 && progress[word.id]?.tested)),
    );
    if (!learned.length) continue;
    const learnedIds = new Set(learned.map(({ id }) => id));
    const passage = passageFor(book, lesson);
    const authored = passage
      ? contextQuestions(passage, book).filter(
          (question) => question.kind === "write-sentence" && learnedIds.has(question.wordId),
        )
      : [];
    questions.push(...authored);
    if (questions.length >= limit) break;

    const covered = new Set(authored.map(({ wordId }) => wordId));
    for (const word of seed ? shuffleSeeded(learned, `${seed}:${lesson}`) : learned) {
      if (covered.has(word.id)) continue;
      const question = writingQuestion(book, word, words);
      if (question) questions.push(question);
      if (questions.length >= limit) break;
    }
    if (questions.length >= limit) break;
  }
  return questions.slice(0, limit);
}
// Adds encounters after mandatory questions; their existing indexes never move.
export function addSessionContext(next: Snapshot, before: Snapshot, words: readonly Word[]): Snapshot {
  const session = next.session;
  if (!session || session.mode === "practice") return next;
  const ids = new Set(words.flatMap((word) => learningItems(word).map((item) => item.id)));
  const books = [...new Set(words.flatMap((word) => bookOfWord(word.id) ?? []))];
  const skills = replaySkills(before.events, before.settings.timezone);
  const candidates = books
    .flatMap((book) =>
      [...new Set(words.filter((word) => bookOfWord(word.id)?.id === book.id).map((word) => word.lesson))].flatMap(
        (lesson) => {
          const passage = passageFor(book, lesson);
          if (!passage) return [];
          const targets = resolvedTargets(passage, book).filter((target) => ids.has(target.wordId));
          if (!targets.length) return [];
          const priority = targets.reduce(
            (sum, target) =>
              sum +
              (Math.max(
                skills[target.wordId]?.recognition?.box ?? 0,
                skills[target.wordId]?.recall?.box ?? 0,
                before.progress[target.wordId]?.box ?? 0,
              ) >= 4
                ? 10
                : 1),
            0,
          );
          return [{ passage, book, priority }];
        },
      ),
    )
    .sort((a, b) => b.priority - a.priority);
  const selected = candidates[0];
  if (!selected) return next;
  const { passage, book } = selected;
  if (session.learnFlow)
    return {
      ...next,
      session: { ...session, contextPrelude: { ...contextText(passage, book), read: false } },
    };
  const extra = contextQuestions(passage, book).filter((q) =>
    session.mode === "learn"
      ? ids.has(q.wordId) && (q.kind === "passage-question" || q.kind === "email-cloze")
      : q.kind === "passage-question",
  );
  const items = new Map(studyWords(book.catalog.words).map((word) => [word.id, word]));
  const mandatory =
    session.mode !== "learn"
      ? session.questions
      : session.questions.map((q): Question => {
          const word = items.get(q.wordId);
          return word && !isContextQuestion(q)
            ? {
                wordId: q.wordId,
                ...(q.senseCheck ? { senseCheck: q.senseCheck } : {}),
                kind: "recall",
                prompt: word.meaning,
                answer: word.text,
                options: [],
              }
            : q;
        });
  return {
    ...next,
    session: {
      ...session,
      questions: [...mandatory, ...extra],
      ...(session.mode === "learn" ? { contextPrelude: { ...contextText(passage, book), read: false } } : {}),
    },
  };
}
