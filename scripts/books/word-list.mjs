import { readFile } from "node:fs/promises";
import { applyWordEdits } from "../lib/dictionary-content.mjs";

const text = (value) => typeof value === "string" && value.trim().length > 0;

// Any book written directly as catalog entries in content/books/<id>/words.json.
export async function buildWordList(root, { id }) {
  const read = async (file) => JSON.parse(await readFile(new URL(`content/books/${id}/${file}`, root), "utf8"));
  const { topics, lessons, words } = await read("words.json");
  for (const word of words) {
    const require = (ok, message) => {
      if (!ok) throw new Error(`${word.id}: ${message}`);
    };
    require([word.id, word.text, word.pos, word.ipa, word.meaning, word.definition].every(text), "missing text");
    require(lessons.some((lesson) => lesson.id === word.lesson), "unknown lesson");
    require(word.examples.length >= 2 &&
      word.examples.every(
        (example) => text(example.text) && text(example.translation),
      ), "needs two translated examples");
  }
  const dictionary = await read("dictionary.json");
  return {
    dictionary: { words: applyWordEdits(words, dictionary), book: dictionary },
    payload: { lessons, topics, words },
    warnings: [],
  };
}
