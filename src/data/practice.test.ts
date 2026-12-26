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
import { hasPractice, makePractice, packLessons, practiceTitles, type PracticeChoice } from "./practice";
import { makeArrangeQuestions, sentenceTiles } from "./sentences";
import { validateSnapshot } from "./validation";
import { makeVerbFormQuestions, verbForms } from "./verb-forms";

const formats = [...practiceTitles.keys()];
const packFor = (book: Book, lessonId: number) => {
  const entry = book.exercises.lessons.find((item) => item.lessonId === lessonId);
  if (!entry?.count) return [];
  const pack = JSON.parse(readFileSync(new URL(`../../public${entry.url}`, import.meta.url), "utf8"));
  return validateClozePack(pack, entry, book.catalog);
};
const round = (book: Book, format: PracticeChoice, words = book.catalog.words, count = 10, canListen = true) =>
  makePractice({
    format,
    words,
    book,
    packs: packLessons(format, words, "seed").flatMap((lesson) => packFor(book, lesson)),
    count,
    seed: `seed-${format}`,
    progress: {},
    canListen,
  });
const identity = (question: Question) => `${question.kind}:${question.wordId}:${question.prompt}`;

describe.each(books.map((book) => [book.id, book] as const))("practice rounds of %s", (_, book) => {
  it.each(formats)("%s fills a round that can be saved, answered and reopened", (format) => {
    if (!hasPractice(format, book.catalog.words, book)) return expect(round(book, format)).toEqual([]);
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
      if (!hasPractice(format, words, book)) continue;
      const packs = [...lessons].flatMap((lesson) => packFor(book, lesson));
      const questions = makePractice({
        format,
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

it("keeps joined and repeated words together", () => {
  expect(sentenceTiles("The manager and the staff checked the list.")).toEqual([
    "The",
    "manager and the",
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

  it("asks mostly for typed or built answers in a mix", () => {
    const mix = round(book, "mix", book.catalog.words, 20);
    const produced = mix.filter(({ kind }) => isTypedKind(kind) || kind === "arrange").length;
    expect(produced).toBeGreaterThanOrEqual(12);
    expect(mix.some(({ kind }) => kind === "build")).toBe(false);
  });
});
