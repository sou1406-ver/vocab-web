import { expect, it } from "vitest";
import { findBookEntries, matchesBookForm, type BookLookupEntry } from "./book-lookup";

const entries: BookLookupEntry[] = [
  { text: "cancel", pos: ["v"], count: 24, lessons: [1, 5], forms: ["cancelled", "cancelling"] },
  { text: "cancellation", pos: ["n"], count: 25, lessons: [1, 2], forms: [] },
  { text: "o'clock", pos: ["n"], count: 11, lessons: [22], forms: [] },
];

it("prioritizes an exact inflection over partial hits", () => {
  const partial = { text: "cancelled order", pos: ["n"], count: 100, lessons: [1], forms: [] };
  expect(findBookEntries([...entries, partial], "cancelled", new Set()).map(({ text }) => text)).toEqual([
    "cancel",
    "cancelled order",
  ]);
  expect(findBookEntries(entries, "cancel", new Set()).map(({ text }) => text)).toEqual(["cancel", "cancellation"]);
  expect(matchesBookForm(entries[0], " Cancelled ")).toBe(true);
});

it("normalizes curly apostrophes and excludes entries already shown in the learning catalog", () => {
  expect(findBookEntries(entries, "o’clock", new Set())).toEqual([entries[2]]);
  expect(findBookEntries(entries, "cancel", new Set(["CANCELLATION"]))).toEqual([entries[0]]);
  expect(findBookEntries(entries, "   ", new Set())).toEqual([]);
});
