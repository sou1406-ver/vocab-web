import { describe, expect, it } from "vitest";
import { cultivationRealms, countLearnedWords } from "../domain/cultivation";
import { answerDaily, dailyCount } from "../domain/daily";
import { answerQuestion, dayKey, dueIds, emptySnapshot, introducedToday, questionAnswerText } from "../domain/learning";
import { learningStreak } from "../domain/streak";
import { crossedCultivation } from "../domain/study-progress";
import { bookById, bookOfWord } from "./catalog";
import {
  atLessonStage,
  beforeRealm,
  emptyTestSnapshot,
  lessonStages,
  passDays,
  testPresets,
  testSnapshot,
  withDailyDone,
} from "./test-states";
import { validateSnapshot } from "./validation";

const at = Date.parse("2026-11-02T05:00:00Z");
const settings = emptySnapshot().settings;
const toeic = bookById("toeic-600")!;
const beginner = bookById("mat-goc")!;
const known = (id: string) => Boolean(bookOfWord(id));

describe("test mode snapshots", () => {
  it.each([toeic, beginner])("builds every preset for $id as valid data", (book) => {
    for (const { values } of Object.values(testPresets)) {
      const snapshot = validateSnapshot(testSnapshot(settings, book, values, at));
      expect(countLearnedWords(snapshot.progress, known)).toBe(values.learned);
      expect(learningStreak(snapshot.events, at)).toBe(values.streak);
      expect(introducedToday(snapshot, at)).toBe(values.introducedToday);
      expect(dueIds(snapshot, at).length).toBeGreaterThanOrEqual(values.due);
      expect(snapshot.settings.bookId).toBe(book.id);
    }
  });

  it("opens a lesson at every stage", () => {
    for (const book of [toeic, beginner])
      for (const [stage] of lessonStages) {
        const next = atLessonStage(emptyTestSnapshot(settings, book), book, 1, stage, "s1", at);
        expect(next, `${book.id} ${stage}`).not.toBeNull();
        const { phase, learnFlow } = validateSnapshot(next).session!;
        if (stage === "question" || stage === "complete") expect(phase).toBe(stage);
        else expect(learnFlow!.steps[learnFlow!.index].kind).toBe(stage);
      }
  });

  it("stands one answer before a realm, past the end of a short book too", () => {
    for (const book of [toeic, beginner])
      for (const realm of [1, 6, cultivationRealms.length - 1]) {
        const start = validateSnapshot(beforeRealm(settings, book, realm, "s1", at));
        const ready = { ...start, session: { ...start.session!, phase: "question" as const } };
        const answer = questionAnswerText(ready.session.questions[0]);
        const after = answerQuestion(ready, "s1", 0, answer, false, at);
        expect(crossedCultivation(ready, after, known)).toEqual([cultivationRealms[realm].words]);
      }
  });

  it("passes a day without touching the clock", () => {
    const today = dayKey(at);
    const question = {
      kind: "cloze-choice" as const,
      wordId: toeic.catalog.words[0].id,
      prompt: "___",
      answer: "a",
      options: ["a", "b"],
      sourceId: "x",
      sourceVersion: "1",
    };
    const start = testSnapshot(settings, toeic, testPresets.steady.values, at);
    const played = answerDaily(start, toeic.catalog, "part-5", today, 0, question, "a", at);
    expect(dailyCount(played.events, today, "part-5")).toBe(1);
    const next = validateSnapshot(passDays(played));
    expect(dailyCount(next.events, today, "part-5")).toBe(0);
    expect(dailyCount(next.events, "2026-11-01", "part-5")).toBe(1);
    expect(introducedToday(next, at)).toBe(0);
    // Words learned today come due, and the streak waits for today's answer.
    expect(dueIds(next, at).length).toBeGreaterThan(dueIds(played, at).length);
    expect(learningStreak(next.events, at)).toBe(6);
    expect(learningStreak(passDays(next).events, at)).toBe(0);
  });

  it("marks a daily challenge as done", () => {
    const next = validateSnapshot(withDailyDone(emptyTestSnapshot(settings, toeic), toeic, "dictation", at));
    expect(dailyCount(next.events, dayKey(at), "dictation")).toBe(5);
    expect(dailyCount(next.events, dayKey(at), "part-5")).toBe(0);
  });
});
