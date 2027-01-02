import { expect, it } from "vitest";
import { advanceLearnFlow, answerQuestion, beginGroupedLearn, emptySnapshot, advanceSession } from "../domain/learning";
import { coreItems, learningItems, needsLearning } from "../domain/lexicon";
import { defaultBook as book } from "./catalog";
import { lessonMaterial } from "./lesson-material";

it("teaches the common meanings one per round and only introduces the others", () => {
  const words = book.catalog.words.filter((word) => learningItems(word).length > 1);
  expect(words.length).toBeGreaterThan(5);
  for (const word of words) {
    const senses = learningItems(word);
    const core = coreItems(word);
    expect(core[0].id).toBe(word.id);
    expect(core.length).toBeLessThan(3);
    let snapshot = emptySnapshot();
    const met: string[] = [];
    for (let round = 0; round < core.length; round++) {
      expect(needsLearning(word, snapshot)).toBe(true);
      const at = Date.parse("2026-12-01T04:00:00Z") + round * 86_400_000;
      const id = `round-${round}`;
      snapshot = beginGroupedLearn(
        { ...snapshot, session: null },
        book.catalog,
        [word],
        "Bài",
        id,
        at,
        lessonMaterial([word], book, id, true),
      );
      const { learnFlow, questions } = snapshot.session!;
      const item = senses.find((sense) => sense.id === questions[0].wordId)!;
      met.push(item.id);
      const others = senses.filter((sense) => sense.id !== item.id).map(({ meaning }) => meaning);
      for (const step of learnFlow!.steps) {
        if ("choices" in step && step.kind !== "choose")
          for (const other of others) expect(step.choices).not.toContain(other);
        if (step.kind === "guess") expect(item.examples.map(({ text }) => text)).toContain(step.prompt);
      }
      while (snapshot.session!.phase === "learn")
        snapshot = advanceLearnFlow(snapshot, id, snapshot.session!.learnFlow!.index, [], undefined, at);
      snapshot = answerQuestion(snapshot, id, 0, questions[0].answer as string, false, at);
      snapshot = advanceSession(snapshot, id, 0, at);
    }
    expect(new Set(met)).toEqual(new Set(core.map(({ id }) => id)));
    expect(needsLearning(word, snapshot)).toBe(false);
  }
});
