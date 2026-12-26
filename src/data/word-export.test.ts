import { expect, it } from "vitest";
import { emptySnapshot } from "../domain/learning";
import { defaultBook } from "./catalog";
import { toAnki, toCsv, wordsToExport } from "./word-export";

const words = defaultBook.catalog.words;
it("exports only the words in the chosen scope", () => {
  const data = emptySnapshot();
  data.savedWords = [words[3].id];
  data.progress[words[0].id] = { tested: true, incorrect: 0 } as (typeof data.progress)[string];
  data.progress[words[1].id] = { tested: false, incorrect: 2 } as (typeof data.progress)[string];
  const ids = (scope: Parameters<typeof wordsToExport>[2]) => wordsToExport(words, data, scope).map(({ id }) => id);
  expect(ids("learned")).toEqual([words[0].id]);
  expect(ids("saved")).toEqual([words[3].id]);
  expect(ids("mistakes")).toEqual([words[1].id]);
  expect(ids("all")).toHaveLength(words.length);
});
it("keeps quotes, commas, tabs and markup inside their own cell", () => {
  const odd = { ...words[0], text: 'a "b", c', meaning: "x\t<y>\nz", examples: [] };
  expect(toCsv([odd]).split("\r\n")[1]).toMatch(/^"a ""b"", c",/);
  const card = toAnki([odd]).split("\n")[2];
  expect(card.split("\t")).toHaveLength(2);
  expect(card).toContain("x &lt;y&gt; z");
});
