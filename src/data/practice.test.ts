import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  advanceSession,
  beginExerciseSession,
  emptySnapshot,
  normalizeAnswer,
} from "../domain/learning";
import { audioText, isTypedKind } from "../domain/question-kinds";
import type { Question, Snapshot } from "../domain/types";
import { singleWordMatch } from "../domain/word-match";
import { books, type Book } from "./catalog";
import { validateClozePack } from "./cloze";
import { explainChoice } from "./explain-choice";
import {
  hasPractice,
  makePractice,
  packLessons,
  pickWords,
  practiceTitles,
  wordLevels,
  type PracticeFormat,
} from "./practice";
import { part5Note } from "./part5";
import { makeArrangeQuestions, sentenceTiles } from "./sentences";
import { validateSnapshot } from "./validation";
import { makeVerbFormQuestions, verbForms } from "./verb-forms";

const formats = [...practiceTitles.keys()];
type Kind = PracticeFormat | "mix";
const kindsOf = (kind: Kind) => (kind === "mix" ? [] : [kind]);
const packFor = (book: Book, lessonId: number) => {
  const entry = book.exercises.lessons.find((item) => item.lessonId === lessonId);
  if (!entry?.count) return [];
  const pack = JSON.parse(readFileSync(new URL(`../../public${entry.url}`, import.meta.url), "utf8"));
  return validateClozePack(pack, entry, book.catalog);
};
const round = (book: Book, format: Kind, words = book.catalog.words, count = 10, canListen = true) =>
  makePractice({
    formats: kindsOf(format),
    words,
    book,
    packs: packLessons(kindsOf(format), words, "seed").flatMap((lesson) => packFor(book, lesson)),
    count,
    seed: `seed-${format}`,
    progress: {},
    canListen,
  });
const identity = (question: Question) => `${question.kind}:${question.wordId}:${question.prompt}`;

describe.each(books.map((book) => [book.id, book] as const))("practice rounds of %s", (_, book) => {
  it.each<Kind>(["mix", ...formats])("%s fills a round that can be saved, answered and reopened", (format) => {
    if (format !== "mix" && !hasPractice(format, book.catalog.words, book))
      return expect(round(book, format)).toEqual([]);
    const questions = round(book, format);
    // The beginner book has only a few words that split into parts.
    if (format === "build" && book.id === "mat-goc") expect(questions.length).toBeGreaterThan(5);
    else expect(questions).toHaveLength(format === "match" ? 6 : 10);
    expect(new Set(questions.map(identity)).size).toBe(questions.length);
    const begun = beginExerciseSession(emptySnapshot(), book.catalog, questions, "Luyện tập", "round", 100);
    let state = validateSnapshot({ ...begun, session: { ...begun.session!, returnTo: "/practice" } });
    if (format === "match" || format === "writing") return;
    questions.forEach((question, index) => {
      state = validateSnapshot(answerQuestion(state, "round", index, question.answer, false, 200 + index));
      expect(state.session!.feedback!.correct, identity(question)).toBe(true);
      state = validateSnapshot(advanceSession(state, "round", index, 201 + index));
    });
    // Practice never schedules a word.
    expect(state.progress).toEqual({});
  });

  it("mixes several kinds, repeats a word only when the set is small, and skips audio without a voice", () => {
    const mix = round(book, "mix", book.catalog.words, 20);
    expect(new Set(mix.map(({ kind }) => kind)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(mix.map(({ wordId }) => wordId)).size).toBe(20);
    expect(round(book, "mix", book.catalog.words, 30, false).some(({ kind }) => kind.startsWith("listen"))).toBe(false);
    const few = round(book, "mix", book.catalog.words.slice(0, 3));
    expect(few).toHaveLength(10);
    expect(new Set(few.map(identity)).size).toBe(10);
  });

  it.each(["mix", "cloze-choice"] as const)("%s keeps four options once many words are learned", (format) => {
    const learned = {
      startedAt: 1,
      startedDay: "2026-12-01",
      tested: true,
      box: 2,
      dueAt: 1,
      correct: 2,
      incorrect: 0,
    };
    const progress = Object.fromEntries(
      book.catalog.words.slice(0, 90).map(({ id }) => [id, learned as Snapshot["progress"][string]]),
    );
    for (const { id: topicId } of book.catalog.topics.slice(0, 4)) {
      const lessons = new Set(book.catalog.lessons.filter((l) => l.topicId === topicId).map(({ id }) => id));
      const words = book.catalog.words.filter(({ lesson }) => lessons.has(lesson));
      if (format !== "mix" && !hasPractice(format, words, book)) continue;
      const packs = [...lessons].flatMap((lesson) => packFor(book, lesson));
      const questions = makePractice({
        formats: kindsOf(format),
        words,
        book,
        packs,
        count: 30,
        seed: topicId,
        progress,
        canListen: true,
      });
      for (const question of questions.filter(({ kind }) => kind === "cloze-choice")) {
        expect(question.options, question.prompt).toHaveLength(4);
        expect(question.options).toContain(question.answer);
      }
    }
  });

  it("asks verb forms that keep the verb and never print the answer", () => {
    const questions = makeVerbFormQuestions(book.catalog.words, book, "seed");
    expect(questions).toHaveLength(verbForms(book.id).length);
    expect(new Set(questions.map(({ wordId }) => wordId)).size).toBe(questions.length);
    for (const { prompt, answer, note, translation } of questions) {
      const sentence = prompt.replace(/\s+\([^()]*\)$/, "");
      expect(prompt.match(/_{3,}/g), prompt).toHaveLength(1);
      expect(singleWordMatch(sentence, answer), prompt).toBeNull();
      expect(note && translation, prompt).toBeTruthy();
    }
  });

  it("cuts sentences into distinct pieces that rebuild the sentence", () => {
    const questions = makeArrangeQuestions(book.catalog.words, book.catalog, "seed");
    expect(questions.length).toBeGreaterThan(book.catalog.words.length * 0.5);
    for (const { answer, tiles, wordId } of questions) {
      const word = book.catalog.words.find(({ id }) => id === wordId)!;
      expect(word.examples.map(({ text }) => text)).toContain(answer.join(" "));
      expect([...tiles].sort()).toEqual([...answer].sort());
      expect(tiles).not.toEqual(answer);
      expect(new Set(tiles.map((tile) => tile.toLowerCase())).size).toBe(tiles.length);
    }
  });
});

describe("words of a practice round", () => {
  const [book] = books;
  const words = book.catalog.words.slice(0, 40);
  const event = (index: number, correct: boolean, questionKind: Question["kind"], at = 100) => ({
    id: `e${index}:${at}`,
    sessionId: "s",
    wordId: words[index].id,
    at,
    day: "2026-12-26",
    correct,
    assisted: false,
    mode: "practice" as const,
    questionKind,
  });
  const snapshot = (events: Snapshot["events"]) => ({ ...emptySnapshot(), events });

  const progress = (box: number) => ({
    startedAt: 1,
    startedDay: "2026-12-26",
    box,
    dueAt: 0,
    correct: 0,
    incorrect: 0,
    tested: true,
    policyVersion: 1 as const,
  });

  it("brings missed words back, leaves room for new ones and keeps known words for last", () => {
    const state = {
      ...snapshot(words.slice(0, 10).map((_, index) => event(index, false, "meaning"))),
      progress: Object.fromEntries(words.slice(10, 30).map(({ id }) => [id, progress(5)])),
    };
    const picked = pickWords(words, state, 10, "seed", -1).map(({ id }) => words.findIndex((word) => word.id === id));
    expect(picked.filter((index) => index < 10)).toHaveLength(4);
    expect(picked.filter((index) => index >= 30)).toHaveLength(6);
    expect(pickWords(words, state, 40, "seed", -1)).toHaveLength(40);
  });

  it("takes six in ten missed words and then due ones when every word was met before", () => {
    const state = {
      ...snapshot(words.slice(0, 14).map((_, index) => event(index, false, "meaning"))),
      progress: Object.fromEntries(
        words.slice(0, 40).map(({ id }, index) => [id, { ...progress(2), dueAt: index < 26 ? 50 : 500 }]),
      ),
    };
    const share = (from: number, to: number) => {
      const picked = pickWords(words.slice(from, to), state, 20, "seed", 100);
      const at = picked.map(({ id }) => words.findIndex((word) => word.id === id));
      expect(new Set(at).size).toBe(20);
      return [at.filter((i) => i < 14).length, at.filter((i) => i >= 14 && i < 26).length];
    };
    expect(share(0, 40)).toEqual([12, 5]);
    // With only two missed words the round is filled from the others instead of repeating them.
    expect(share(12, 40)[0]).toBe(2);
  });

  it("judges a word by its latest answer and calls it known at the 30-day step", () => {
    const levels = wordLevels(
      snapshot([
        event(0, false, "recall", 1),
        event(0, true, "recall", 2),
        event(1, true, "meaning"),
        event(2, false, "arrange"),
      ]),
    );
    expect(words.slice(0, 4).map(({ id }) => levels.get(id))).toEqual(["met", "met", "missed", undefined]);
    const boxes = { [words[0].id]: progress(4), [words[1].id]: progress(5) };
    const learned = wordLevels({ ...snapshot([]), progress: boxes });
    expect(words.slice(0, 2).map(({ id }) => learned.get(id))).toEqual(["met", "known"]);
  });

  it("never asks a new word from memory alone", () => {
    const kinds = Array.from({ length: 12 }, (_, turn) =>
      makePractice({
        formats: [],
        words: shuffled(turn),
        book,
        packs: [],
        count: 10,
        seed: `${turn}`,
        progress: {},
        canListen: true,
      }),
    ).flat();
    expect(kinds.some(({ kind }) => kind === "recall" || kind === "cloze")).toBe(false);
  });
  const shuffled = (turn: number) => book.catalog.words.slice(turn * 10, turn * 10 + 10);
});

it("rejects a wrong order and shows the whole sentence", () => {
  const [question] = makeArrangeQuestions(books[0].catalog.words, books[0].catalog, "seed");
  const begun = beginExerciseSession(emptySnapshot(), books[0].catalog, [question], "Câu", "one", 100);
  const answered = answerQuestion(begun, "one", 0, question.tiles, false, 101);
  expect(answered.session!.feedback).toMatchObject({ correct: false, answer: question.answer.join(" ") });
  expect(validateSnapshot(answered)).toBe(answered);
  expect(() =>
    validateSnapshot({
      ...begun,
      session: { ...begun.session!, questions: [{ ...question, tiles: question.tiles.slice(1) }] },
    }),
  ).toThrow();
});

it("takes turns between the chosen kinds, with writing last", () => {
  const book = books[0];
  const formats: PracticeFormat[] = ["arrange", "part-5", "recognition", "writing"];
  const words = book.catalog.words.slice(0, 60);
  const questions = makePractice({
    formats,
    words,
    book,
    packs: packLessons(formats, words, "seed").flatMap((lesson) => packFor(book, lesson)),
    count: 20,
    seed: "own",
    progress: {},
    canListen: true,
  });
  expect(questions).toHaveLength(20);
  const kinds = questions.map(({ kind }) => kind);
  expect(kinds.slice(-5)).toEqual(Array(5).fill("write-sentence"));
  expect(new Set(kinds.slice(0, -5)).size).toBeGreaterThanOrEqual(3);
  const begun = beginExerciseSession(emptySnapshot(), book.catalog, questions, "Luyện tập", "own", 100);
  expect(() => validateSnapshot(begun)).not.toThrow();
});

it("offers the old and the new Part 5 questions, and explains the new ones", () => {
  const questions = round(books[0], "part-5", books[0].catalog.words, 60);
  expect(questions).toHaveLength(60);
  expect(questions.some(({ kind }) => kind === "word-form-choice")).toBe(true);
  expect(
    questions
      .map(part5Note)
      .filter(Boolean)
      .every((note) => note!.why && note!.vi),
  ).toBe(true);
  expect(questions.map(part5Note).some(Boolean)).toBe(true);
});

it("cuts a sentence into four or five phrases and keeps joined words together", () => {
  expect(sentenceTiles("The seminar teaches techniques of persuasion to increase sales.")).toEqual([
    "The seminar",
    "teaches",
    "techniques of persuasion",
    "to increase",
    "sales.",
  ]);
  expect(sentenceTiles("The manager and the staff checked the list.")).toEqual([
    "The manager and the",
    "staff",
    "checked",
    "the list.",
  ]);
  expect(sentenceTiles("I am sad.")).toBeNull();
});

it("plays the full sentence or the word, never the Vietnamese answer", () => {
  const book = books[0];
  for (const question of [...round(book, "listen-cloze"), ...round(book, "listen-meaning")]) {
    const word = book.catalog.words.find(({ id }) => id === question.wordId)!;
    const audio = audioText(question, word);
    expect(audio).not.toContain("_");
    expect(normalizeAnswer(audio)).toContain(normalizeAnswer(word.text));
  }
});

describe("learning from a miss", () => {
  const book = books[0];
  const start = (questions: Question[], returnTo?: string) => {
    const begun = beginExerciseSession(emptySnapshot(), book.catalog, questions, "Luyện tập", "miss", 100);
    return { ...begun, session: { ...begun.session!, ...(returnTo ? { returnTo } : {}) } };
  };

  it("brings a missed question back once at the end of a practice round, never elsewhere", () => {
    const questions = round(book, "recognition").slice(0, 2);
    const wrong = (question: Question) => (question.options as string[]).find((option) => option !== question.answer)!;
    let state = validateSnapshot(
      answerQuestion(start(questions, "/practice"), "miss", 0, wrong(questions[0]), false, 101),
    );
    expect(state.session!.questions).toHaveLength(3);
    expect(state.session!.questions[2]).toMatchObject({ kind: questions[0].kind, wordId: questions[0].wordId });
    state = advanceSession(state, "miss", 0, 102);
    state = advanceSession(answerQuestion(state, "miss", 1, questions[1].answer, false, 103), "miss", 1, 104);
    state = validateSnapshot(answerQuestion(state, "miss", 2, wrong(questions[0]), false, 105));
    expect(state.session!.questions).toHaveLength(3);
    const lesson = answerQuestion(start(questions), "miss", 0, wrong(questions[0]), false, 101);
    expect(lesson.session!.questions).toHaveLength(2);
  });

  it("names what the chosen answer means and the part of speech the sentence needs", () => {
    const word = book.catalog.words.find(({ text }) => text === "agreement")!;
    const question = (kind: string, answer: string) => ({ kind, wordId: word.id, prompt: "___", answer }) as Question;
    expect(explainChoice(question("word-form-choice", "agreement"), "agree", word, book.catalog)).toMatchObject({
      text: "agree",
      pos: "v",
      needs: "n",
    });
    const assurance = book.catalog.words.find(({ text }) => text === "assurance")!;
    const assured = { ...question("word-form-choice", "assured"), wordId: assurance.id } as Question;
    expect(explainChoice(assured, "assurance", assurance, book.catalog)?.needs).toBeUndefined();
    const other = book.catalog.words.find(({ text }) => text === "cancellation")!;
    expect(explainChoice(question("meaning", word.meaning), other.meaning, word, book.catalog)).toMatchObject({
      text: "cancellation",
    });
    expect(explainChoice(question("recall", "agreement"), "zzzz", word, book.catalog)).toBeNull();
    expect(explainChoice(question("recall", "agreement"), "Agreement", word, book.catalog)).toBeNull();
  });

  it("asks new words mostly for typed answers and never puts them in a whole sentence to order", () => {
    const mix = round(book, "mix", book.catalog.words, 20);
    const produced = mix.filter(({ kind }) => isTypedKind(kind)).length;
    // These words are all new, so typing from the meaning alone is left out and a little more is chosen.
    expect(produced).toBeGreaterThanOrEqual(mix.length * 0.4);
    expect(mix.some(({ kind }) => kind === "arrange" || kind === "match" || kind === "write-sentence")).toBe(false);
  });
});
