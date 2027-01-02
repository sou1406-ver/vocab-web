import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { coreItemIds } from "../domain/lexicon";
import { books } from "./catalog";
import pictures from "./word-pictures.json";

it("gives every book word, and every meaning that is taught, a picture that exists", () => {
  const ids = books.flatMap(({ catalog }) => catalog.words.flatMap(coreItemIds));
  expect(ids.length).toBeGreaterThan(700);
  expect(ids.filter((id) => !(id in pictures))).toEqual([]);
  const known = new Set(ids);
  expect(Object.keys(pictures).filter((id) => !known.has(id))).toEqual([]);
  const names = [...new Set(Object.values(pictures).flat()), "memo", "headphone", "bullseye", "repeat-button"];
  expect(names.filter((name) => !existsSync(`public/pictures/${name}.svg`))).toEqual([]);
});
