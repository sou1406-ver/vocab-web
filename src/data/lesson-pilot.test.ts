import { afterEach, expect, it } from "vitest";
import { bookById } from "./catalog";
import { applyContentEdits, readEdit } from "./content-edits";
import { lessonPilotFor } from "./lesson-pilot";
import { emptySnapshot } from "../domain/learning";
import { lessonQuestionGroups, lessonStages, recordLessonEvidence } from "../domain/lesson-pilot";
import { validateSnapshot } from "./validation";

const book = bookById("toeic-600")!;
afterEach(() => applyContentEdits([]));

it("publishes only the selected pilot stage without editing the catalog fingerprint", () => {
  const original = lessonPilotFor(book, 1)!;
  const version = book.catalog.version;
  const packs = JSON.stringify(book.exercises);
  expect(lessonStages.every((stage) => original[stage].status === "draft")).toBe(true);
  const data = { ...original, words: { ...original.words, status: "reviewed" } };
  const edit = readEdit({
    kind: "exercise",
    bookId: book.id,
    target: "lesson-pilot:1",
    lessonId: 1,
    data,
    hidden: false,
  });
  expect(edit).not.toBeNull();
  applyContentEdits([edit!]);
  expect(lessonPilotFor(book, 1)?.words.status).toBe("reviewed");
  expect(lessonPilotFor(book, 1)?.context.status).toBe("draft");
  expect(book.catalog.version).toBe(version);
  expect(JSON.stringify(book.exercises)).toBe(packs);
});

it("records only targeted evidence, retains the event format and never changes the review date", () => {
  const at = Date.parse("2026-12-05T10:00:00+07:00");
  const snapshot = emptySnapshot();
  snapshot.progress["abide-by-1"] = {
    box: 3,
    correct: 4,
    incorrect: 0,
    dueAt: at + 1000,
    tested: true,
    startedAt: at,
    startedDay: "2026-12-05",
    policyVersion: 1,
  };
  const pilot = lessonPilotFor(book, 1)!;
  const questions = [...lessonQuestionGroups(pilot, "context"), ...lessonQuestionGroups(pilot, "reading")];
  const answers = questions.map(({ answer }) => answer);
  const next = recordLessonEvidence(snapshot, book.catalog, "context", questions, answers, "fixture", at);
  expect(validateSnapshot(next).events).toHaveLength(questions.filter((item) => item.wordId).length);
  expect(next.events[0]).toMatchObject({ id: "fixture:0", mode: "practice", questionKind: "word-choice" });
  expect(next.progress["abide-by-1"]).toMatchObject({ dueAt: at + 1000, box: 3 });
  expect(recordLessonEvidence(next, book.catalog, "context", questions, answers, "fixture", at)).toBe(next);
});
