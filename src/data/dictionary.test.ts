import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyWordEdits, linkBook, validateDictionary } from "../../scripts/lib/dictionary-content.mjs";
import { defaultBook } from "./catalog";
import {
  loadDictionaryEntry,
  loadWordDictionary,
  searchDictionary,
  splitSenses,
  type BookDictionaryWord,
  type DictionaryIndex,
} from "./dictionary";
import { isWord } from "./validation";

const file = (path: string) => JSON.parse(readFileSync(`public/dictionary/${path}.json`, "utf8"));
const words = defaultBook.catalog.words;
const sense = { id: "en:hire#v1", pos: "v", meaning: "thuê", origin: "dictionary", status: "draft" };
const hire = { id: "en:hire", text: "hire", senses: [sense] };
const flat = {
  id: "hire-13",
  lesson: 13,
  text: "hire",
  pos: "n",
  ipa: "/haɪr/",
  meaning: "nhân viên mới; (v) tuyển dụng",
  definition: "an employee",
  examples: [{ text: "The new hire is here.", translation: "Nhân viên mới đã đến." }],
  family: [],
  synonyms: [],
  antonyms: [],
  parts: [],
};
const link = { wordId: "hire-13", entryId: "en:hire", senseIds: [] as string[] };

afterEach(() => vi.unstubAllGlobals());

describe("Từ điển dùng chung", () => {
  it("links all 600 book words to at least one sense, keeping their IDs", () => {
    const linked = defaultBook.catalog.lessons.flatMap(
      ({ id }) => file(`toeic-600/${id}`).words as BookDictionaryWord[],
    );
    expect(linked.map(({ wordId }) => wordId).sort()).toEqual(words.map(({ id }) => id).sort());
    for (const item of linked) expect(splitSenses(item).taught, item.wordId).not.toHaveLength(0);
  });

  it("leaves one part of speech in each taught meaning", () => {
    for (const word of words) {
      expect(isWord(word), word.id).toBe(true);
      expect(word.meaning, word.id).not.toMatch(/\((n|v|adj|adv|prep)\)/);
      expect(word.pos, word.id).not.toBe("");
    }
  });

  it("keeps unreviewed dictionary meanings out of the learning catalog", () => {
    const catalog = JSON.stringify(words);
    expect(catalog.includes('"origin":')).toBe(false);
    expect(catalog.includes('"status":"draft"')).toBe(false);
  });

  it("accepts words saved before the extra uses existed and rejects broken ones", () => {
    expect(isWord(flat)).toBe(true);
    expect(isWord({ ...flat, also: [{ pos: "v", meaning: "tuyển dụng" }] })).toBe(true);
    expect(isWord({ ...flat, also: [{ pos: "v" }] })).toBe(false);
  });

  it("edits only meaning fields", () => {
    const edit = { pos: "n", meaning: "nhân viên mới", also: [{ pos: "v", meaning: "tuyển dụng" }] };
    const [word] = applyWordEdits([flat], { version: 1, items: [{ ...link, edit }] });
    expect(word).toEqual({ ...flat, ...edit });
    expect(() => applyWordEdits([flat], { version: 1, items: [{ ...link, edit: { id: "x" } }] })).toThrow(
      "Unsupported",
    );
    expect(() => applyWordEdits([flat], { version: 1, items: [] })).toThrow("not linked");
  });

  it("adds the book meaning when the dictionary has no matching sense", () => {
    const { entries, links, report } = linkBook([hire], [flat], { items: [link] });
    expect(report).toEqual({ linked: 0, addedSenses: 1, addedEntries: 0 });
    expect(entries[0].senses.map(({ origin }: { origin: string }) => origin)).toEqual(["book", "dictionary"]);
    expect(links[0].senseIds).toEqual([entries[0].senses[0].id]);
    expect(hire.senses).toHaveLength(1);
    expect(() => linkBook([hire], [flat], { items: [{ ...link, senseIds: ["en:hire#n9"] }] })).toThrow("Unknown");
  });

  it("rejects duplicate IDs and empty meanings", () => {
    expect(() => validateDictionary([hire, hire])).toThrow("duplicated");
    expect(() => validateDictionary([{ ...hire, senses: [{ ...sense, meaning: "" }] }])).toThrow("Invalid");
  });

  it("loads a word through its lesson, retries after a failure and looks up other words by letter", async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce({ ok: false })
      .mockImplementation(async (url: string) => ({
        ok: true,
        json: async () => file(url.replace("/dictionary/", "").replace(".json", "")),
      }));
    vi.stubGlobal("fetch", request);
    await expect(loadDictionaryEntry("airport")).rejects.toThrow("Không tải được");
    expect((await loadDictionaryEntry("Airport"))?.id).toBe("en:airport");
    const word = words.find(({ id }) => id === "party-1")!;
    const item = await loadWordDictionary(word, "toeic-600");
    expect(splitSenses(item!).taught[0].meaning).toBe(word.meaning);
    expect(splitSenses(item!).others.map(({ meaning }) => meaning)).toContain("bữa tiệc");
  });

  it("searches English first, then Vietnamese, without words already in the lessons", () => {
    const index: DictionaryIndex = [
      ["airport", "n", "sân bay"],
      ["air", "n", "không khí"],
      ["party", "n", "bữa tiệc"],
      ["plane", "n", "máy bay"],
    ];
    const find = (query: string) => searchDictionary(index, query, new Set(["party"])).map(([text]) => text);
    expect(find("air")).toEqual(["air", "airport"]);
    expect(find("may bay")).toEqual(["plane"]);
    expect(find("party")).toEqual([]);
    expect(find("a")).toEqual([]);
  });
});
