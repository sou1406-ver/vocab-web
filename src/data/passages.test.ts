import { afterEach, describe, expect, it } from "vitest";
import { bookById } from "./catalog";
import { applyContentEdits, readEdit } from "./content-edits";
import {
  addSessionContext,
  bundledPassages,
  contextQuestions,
  passageFor,
  quickWritingQuestions,
  validPassage,
} from "./passages";
import {
  advanceSession,
  answerQuestion,
  beginExerciseSession,
  beginSession,
  beginSkillReview,
  emptySnapshot,
  finishSession,
} from "../domain/learning";
import { learningItems } from "../domain/lexicon";
import { isContextQuestion, validContextQuestion } from "../domain/context";
import { replaySkills } from "../domain/skills";
import { validateSnapshot } from "./validation";
import { createChange, importChange, materialize } from "./sync";

const book = bookById("toeic-600")!;
const at = Date.parse("2026-12-03T04:00:00Z");
afterEach(() => applyContentEdits([]));

it("opens quick writing for learned words even when the lesson passage is a draft", () => {
  const snapshot = emptySnapshot();
  const words = book.catalog.words.filter(({ lesson }) => lesson === 19);
  expect(quickWritingQuestions(book, snapshot.progress, 3)).toEqual([]);
  for (const word of words) {
    snapshot.progress[word.id] = {
      startedAt: at,
      startedDay: "2026-12-03",
      tested: true,
      box: 2,
      dueAt: at + 86400000,
      correct: 1,
      incorrect: 0,
      policyVersion: 1,
    };
  }
  const questions = quickWritingQuestions(book, snapshot.progress, 3);
  expect(questions).toHaveLength(3);
  const primaryIds = words.map((word) => learningItems(word)[0].id);
  expect(questions.every((question) => validContextQuestion(question) && primaryIds.includes(question.wordId))).toBe(
    true,
  );
  const next = beginExerciseSession(snapshot, book.catalog, questions, "Đặt câu", "quick-writing", at);
  expect(next.session?.mode).toBe("practice");
  expect(next.progress).toEqual(snapshot.progress);
});
function approved(lesson: number) {
  const passage = {
    ...structuredClone(bundledPassages.find((p) => p.lessonId === lesson)!),
    status: "reviewed" as const,
  };
  const edit = readEdit({
    kind: "exercise",
    bookId: book.id,
    target: passage.id,
    lessonId: lesson,
    data: passage,
    hidden: false,
    updatedAt: at,
  })!;
  expect(edit).not.toBeNull();
  return { passage, edit };
}
function seeded() {
  const before = emptySnapshot();
  for (const word of book.catalog.words.filter((w) => w.lesson === 1 || w.lesson === 19))
    for (const item of learningItems(word))
      before.progress[item.id] = {
        startedAt: at - 86400000,
        startedDay: "2026-12-02",
        tested: true,
        box: word.lesson === 19 ? 4 : 1,
        dueAt: at - 1,
        correct: 3,
        incorrect: 0,
        policyVersion: 1,
      };
  return before;
}
describe("context pilot publication and learning contracts", () => {
  it("validates both drafts, form variation and taught patterns without publishing them", () => {
    for (const p of bundledPassages) {
      expect(validPassage(p, book)).toBe(true);
      expect(p.status).toBe("draft");
      expect(passageFor(book, p.lessonId)).toBeUndefined();
    }
    const cloze = bundledPassages[1].clozes.find((q) => q.wordId === "customer-19")!;
    expect(cloze.answer).toBe("customers");
    const source = bundledPassages[1];
    for (const mutate of [
      (p: typeof source) => {
        p.text = "Too short.";
      },
      (p: typeof source) => {
        p.targets[0].wordId = "unknown";
      },
      (p: typeof source) => {
        p.targets[0].senseId = "rush";
      },
      (p: typeof source) => {
        p.targets[0].forms = ["invisible-word"];
      },
      (p: typeof source) => {
        p.collocations[0].pattern = "invented pattern";
      },
      (p: typeof source) => {
        p.questions[0].options = ["invalid"];
      },
    ]) {
      const bad = structuredClone(source);
      mutate(bad);
      expect(validPassage(bad, book)).toBe(false);
    }
  });
  it("publishes through existing exercise edits without changing the catalog or old exercise packs", () => {
    const version = book.catalog.version,
      packs = structuredClone(book.exercises.lessons);
    const { passage, edit } = approved(19);
    applyContentEdits([edit]);
    expect(passageFor(book, 19)).toEqual(passage);
    expect(book.catalog.version).toBe(version);
    expect(book.exercises.lessons).toEqual(packs);
    applyContentEdits([{ ...edit, hidden: true }]);
    expect(passageFor(book, 19)).toBeUndefined();
    expect(readEdit({ ...edit, target: "context:toeic-600:1" })).toBeNull();
  });
  it("preserves old sessions when drafts are not reviewed", () => {
    const before = emptySnapshot(),
      words = book.catalog.words.filter((w) => w.lesson === 1).slice(0, 5);
    const next = beginSession(before, book.catalog, words, "learn", "fallback", "s", at);
    expect(addSessionContext(next, before, words)).toBe(next);
    expect(validateSnapshot(JSON.parse(JSON.stringify(next)))).toEqual(next);
  });
  it("does not add a passage question whose assigned word is outside the learn batch", () => {
    const { passage, edit } = approved(1);
    applyContentEdits([edit]);
    const outside = new Set(
      contextQuestions(passage, book)
        .filter((q) => q.kind === "passage-question")
        .map((q) => q.wordId),
    );
    const words = book.catalog.words.filter((word) => word.lesson === 1 && !outside.has(word.id));
    const before = emptySnapshot();
    const next = beginSession(before, book.catalog, words, "learn", "Bài 1", "context-scope", at);
    const result = addSessionContext(next, before, words);
    expect(result.session!.questions.every((question) => !outside.has(question.wordId))).toBe(true);
  });
  it("limits saved passage evidence to the actual learn batch", () => {
    const { edit } = approved(1);
    applyContentEdits([edit]);
    const before = emptySnapshot();
    const words = book.catalog.words.filter((word) => word.id === "abide-by-1");
    const next = addSessionContext(
      beginSession(before, book.catalog, words, "learn", "Bài 1", "limited-context", at),
      before,
      words,
    );
    const index = next.session!.questions.findIndex((q) => q.kind === "passage-question");
    expect(index).toBeGreaterThan(0);
    const session = {
      ...next.session!,
      index,
      phase: "question" as const,
      contextPrelude: { ...next.session!.contextPrelude!, read: true },
    };
    const after = answerQuestion({ ...next, session }, session.id, index, session.questions[index].answer, false, at);
    expect(after.events[0].contextEvidence?.targetIds).toEqual(["abide-by-1"]);
  });
  it("runs read → cards → one typed question per existing item → email cloze and survives reload", () => {
    applyContentEdits([approved(1).edit]);
    const before = emptySnapshot(),
      words = book.catalog.words.filter((w) => w.lesson === 1).slice(0, 5);
    let state = addSessionContext(beginSession(before, book.catalog, words, "learn", "learn", "s", at), before, words);
    expect(state.session!.contextPrelude?.read).toBe(false);
    state = advanceSession(state, "s", 0, at);
    expect(state.session!.phase).toBe("learn");
    expect(state.session!.contextPrelude?.read).toBe(true);
    for (let i = 0; i < 5; i++) {
      state = advanceSession(state, "s", i, at);
      expect(state.session!.questions[i].kind).toBe("recall");
      state = answerQuestion(state, "s", i, state.session!.questions[i].answer, false, at);
      state = advanceSession(validateSnapshot(JSON.parse(JSON.stringify(state))), "s", i, at);
    }
    expect(state.session!.phase).toBe("question");
    expect(state.session!.questions[5].kind).toBe("email-cloze");
    const progress = structuredClone(state.progress);
    state = answerQuestion(state, "s", 5, state.session!.questions[5].answer, false, at);
    expect(state.progress).toEqual(progress);
    expect(state.events.at(-1)!.id).toBe("s:5");
    expect(validateSnapshot(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });
  it("keeps every mandatory review and its indexes, prioritizing box ≥4 only for extra passage selection", () => {
    applyContentEdits([approved(1).edit, approved(19).edit]);
    const before = seeded(),
      words = [
        book.catalog.words.find((w) => w.id === "agreement-1")!,
        book.catalog.words.find((w) => w.id === "customer-19")!,
      ];
    const next = beginSkillReview(
      before,
      book.catalog,
      words.map((word) => ({ word, skill: "recognition" })),
      "review",
      "r",
      at,
    );
    const result = addSessionContext(next, before, words),
      mandatory = next.session!.questions;
    expect(result.session!.questions.slice(0, mandatory.length)).toEqual(mandatory);
    const extra = result.session!.questions.slice(mandatory.length);
    expect(extra).toHaveLength(2);
    expect(extra.every(isContextQuestion)).toBe(true);
    expect(extra.every((q) => isContextQuestion(q) && q.context?.passageId === "context:toeic-600:19")).toBe(true);
    expect(result.session!.contextPrelude).toBeUndefined();
    expect(result.progress).toEqual(next.progress);
  });
  it("grades all six kinds, records target evidence and never changes word or skill progress", () => {
    const { passage } = approved(19),
      questions = contextQuestions(passage, book),
      before = seeded();
    expect(new Set(questions.map((q) => q.kind)).size).toBe(6);
    for (const [index, q] of questions.entries()) {
      const session = beginExerciseSession(before, book.catalog, [q], "context", `c${index}`, at);
      const input = q.kind === "write-sentence" ? [`I used ${q.answer} in this sentence.`, "okay"] : q.answer;
      const after = answerQuestion(session, session.session!.id, 0, input, false, at);
      expect(after.progress).toEqual(before.progress);
      expect(replaySkills(after.events)).toEqual(replaySkills(before.events));
      expect(validateSnapshot(JSON.parse(JSON.stringify(after)))).toEqual(after);
      const evidence = after.events[0].contextEvidence!;
      if (q.kind === "collocation")
        expect(evidence.type).toBe(q.options.length ? "recognition-in-context" : "recall-in-context");
      expect(evidence.targetIds).toHaveLength(["passage-question", "listen-question"].includes(q.kind) ? 5 : 1);
      expect(after.events[0]).toMatchObject({ mode: "practice", scoringVersion: 7 });
      if (q.kind === "write-sentence") {
        expect(evidence).toMatchObject({ input: input[0], assessment: "okay", type: "self-written" });
        expect(finishSession(after, true, at).history[0].total).toBe(0);
      } else expect(after.events[0].correct).toBe(true);
      expect(answerQuestion(after, session.session!.id, 0, input, false, at)).toBe(after);
    }
  });
  it("keeps incorrect context answers as attempts without claiming recognition evidence", () => {
    const q = contextQuestions(approved(19).passage, book).find((q) => q.kind === "passage-question")!;
    const state = beginExerciseSession(emptySnapshot(), book.catalog, [q], "context", "wrong", at);
    const after = answerQuestion(state, "wrong", 0, "wrong", false, at);
    expect(after.events[0].contextEvidence?.targetIds).toEqual([]);
    expect(after.progress).toEqual({});
    const writing = contextQuestions(approved(19).passage, book).find((q) => q.kind === "write-sentence")!;
    const write = beginExerciseSession(emptySnapshot(), book.catalog, [writing], "write", "w", at);
    expect(() => answerQuestion(write, "w", 0, ["recharge", "okay"], false, at)).toThrow();
  });
  it("round trips evidence and written sentences through backups and deduplicated cloud replay", () => {
    const q = contextQuestions(approved(19).passage, book).find((q) => q.kind === "write-sentence")!;
    const before = seeded(),
      session = beginExerciseSession(before, book.catalog, [q], "write", "cloud", at);
    const after = answerQuestion(session, "cloud", 0, ["There is no extra charge today.", "confident"], false, at);
    const seed = { change: importChange(before, "seed", "a", "initial"), order: 1, committedAt: at };
    const change = { change: createChange(before, after, "write", "a", "initial")!, order: 2, committedAt: at + 1 };
    const replay = materialize([seed, change, change]);
    expect(replay.events).toEqual(after.events);
    expect(replay.progress).toEqual(before.progress);
    expect(validateSnapshot(JSON.parse(JSON.stringify(replay)))).toEqual(replay);
    const malformed = structuredClone(after);
    malformed.events[0].contextEvidence!.assessment = "bad" as "okay";
    expect(() => validateSnapshot(malformed)).toThrow();
    const missing = structuredClone(after);
    delete missing.events[0].contextEvidence;
    expect(() => validateSnapshot(missing)).toThrow();
    expect(validateSnapshot(emptySnapshot())).toEqual(emptySnapshot());
  });
});
