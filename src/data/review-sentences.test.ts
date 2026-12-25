import { expect, it } from "vitest";
import list from "../../content/books/toeic-600/review-sentences.json";
import { validateReviewSentences } from "../../scripts/lib/clip-content.mjs";
import { advanceSession, answerQuestion, beginSkillReview, emptySnapshot } from "../domain/learning";
import { skillOf } from "../domain/skills";
import { bookById } from "./catalog";
import { reviewTranslation, withReviewSentences } from "./review-sentences";
import { validateSnapshot } from "./validation";

const { catalog } = bookById("toeic-600")!;
const lesson = catalog.words.filter((word) => word.lesson === 32);
const at = Date.parse("2026-12-26T04:00:00Z");
const day = 86_400_000;
const learned = () => {
  const snapshot = emptySnapshot();
  for (const word of lesson)
    snapshot.progress[word.id] = {
      startedAt: at - day,
      startedDay: "2026-12-25",
      tested: true,
      box: 1,
      dueAt: at - 1,
      correct: 1,
      incorrect: 0,
      policyVersion: 1,
    };
  return snapshot;
};

it("covers every word of the lessons that have film moments", () => {
  const covered = new Set(list.map(({ wordId }) => wordId));
  // Words split by sense keep their old sentences.
  for (const id of [24, 27, 29, 31, 32, 40, 42, 49])
    for (const word of catalog.words.filter((item) => item.lesson === id && !item.lexeme))
      expect(covered.has(word.id)).toBe(true);
});

it("rejects sentences the learner has already met", () => {
  expect(() => validateReviewSentences(list, catalog.words, [])).not.toThrow();
  expect(() => validateReviewSentences(list, catalog.words, [list[0].sentences[1].en])).toThrow("already used");
});

it.each(["recognition", "recall"] as const)("reviews %s with a new sentence and the same schedule", (skill) => {
  const items = lesson.map((word) => ({ word, skill }));
  let before = learned();
  const used = new Set<string>();
  for (let round = 0; round < 3; round++) {
    const time = at + round * 40 * day;
    const planned = beginSkillReview(before, catalog, items, "Ôn", `r${round}`, time);
    let next = withReviewSentences(planned, before, lesson);
    validateSnapshot(JSON.parse(JSON.stringify(next)));
    let plain = planned;
    for (const [index, question] of next.session!.questions.entries()) {
      const old = planned.session!.questions[index];
      const word = lesson[index];
      const sentence =
        question.kind === "meaning"
          ? question.prompt.split("\n")[1]
          : question.prompt.replace("________", question.answer as string);
      expect(word.examples.map(({ text }) => text)).not.toContain(sentence);
      expect(reviewTranslation(sentence)).toBeTruthy();
      expect(used.has(sentence)).toBe(false);
      used.add(sentence);
      expect([question.wordId, question.answer, skillOf(question.kind)]).toEqual([
        old.wordId,
        old.answer,
        skillOf(old.kind),
      ]);
      next = answerQuestion(next, `r${round}`, index, question.answer as string, false, time);
      next = advanceSession(next, `r${round}`, index, time);
      plain = answerQuestion(plain, `r${round}`, index, old.answer as string, false, time);
      plain = advanceSession(plain, `r${round}`, index, time);
    }
    expect(next.progress).toEqual(plain.progress);
    before = next;
  }
});

it("leaves words without new sentences as they were", () => {
  const words = catalog.words.filter((word) => word.lesson === 33);
  const planned = beginSkillReview(
    emptySnapshot(),
    catalog,
    words.map((word) => ({ word, skill: "recall" as const })),
    "Ôn",
    "other",
    at,
  );
  expect(withReviewSentences(planned, emptySnapshot(), words)).toEqual(planned);
});
