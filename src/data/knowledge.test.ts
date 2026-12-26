import { expect, it } from "vitest";
import grammar from "../../content/knowledge/grammar.json";
import readings from "../../content/knowledge/readings.json";
import { validateGrammar, validateReadings } from "../../scripts/lib/knowledge-content.mjs";
import { defaultBook } from "./catalog";

const { catalog } = defaultBook;
it("has one checked reading for every topic", () => {
  expect(() => validateReadings(readings, catalog)).not.toThrow();
  expect(new Set(readings.map(({ topicId }) => topicId))).toEqual(new Set(catalog.topics.map(({ id }) => id)));
  expect(() => validateGrammar(grammar, new Set(readings.map(({ slug }) => slug)))).not.toThrow();
});
it("rejects broken word links, wrong answers and duplicate slugs", () => {
  const broken = structuredClone(readings);
  broken[0].paragraphs[0].en = "A [[nothing-99|nothing]].";
  expect(() => validateReadings(broken, catalog)).toThrow(/unknown vocabulary ID: nothing-99/);
  const wrong = structuredClone(readings);
  wrong[1].questions[0].answer = "Elsewhere";
  expect(() => validateReadings(wrong, catalog)).toThrow(/answer is not an option/);
  expect(() => validateReadings([readings[0], readings[0]], catalog)).toThrow(/Duplicate article slug/);
});
