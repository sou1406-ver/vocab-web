import { expect, it } from "vitest";
import { grammarNotes } from "./articles";
import { noteGroups } from "./note-groups";

it("puts every note in exactly one named group", () => {
  const groups = [...noteGroups(false), ...noteGroups(true)];
  expect(groups.some(({ title }) => title === "Bài khác")).toBe(false);
  const slugs = groups.flatMap(({ notes }) => notes.map(({ slug }) => slug));
  expect(slugs.toSorted()).toEqual(grammarNotes.map(({ slug }) => slug).toSorted());
});
