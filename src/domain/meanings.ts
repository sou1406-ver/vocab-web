import confusable from "../../content/books/toeic-600/confusable.json" with { type: "json" };
import type { Word } from "./types";

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
export const glosses = (meaning: string) =>
  normalize(meaning)
    .replace(/\([^)]*\)/g, " ")
    .split(/[;,]/)
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean);
const contains = (whole: string, part: string) => ` ${whole} `.includes(` ${part} `);

/** True when one Vietnamese gloss repeats another as whole words, so both could answer the same question. */
export const meaningsOverlap = (a: string, b: string) =>
  glosses(a).some((left) => glosses(b).some((right) => contains(left, right) || contains(right, left)));

const plainIpa = (word: Word) => word.ipa.replace(/[^\p{L}]/gu, "");
export const soundsSame = (a: Word, b: Word) =>
  normalize(a.text) === normalize(b.text) || (plainIpa(a) !== "" && plainIpa(a) === plainIpa(b));

const pairs = new Set(confusable.pairs.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
const rootId = (word: Word) => word.id.match(/^family:(.+):\d+$/)?.[1] ?? word.groupWordId ?? word.id;

/** Hand-checked pairs from one lesson that fit each other's sentence, or mean nearly the same. */
export const confusableWords = (a: Word, b: Word) => pairs.has(`${rootId(a)}|${rootId(b)}`);

const examplePos: Readonly<Record<string, string>> = confusable.examplePos;
/** The word as its example sentence uses it, when that differs from the taught part of speech. */
export const asUsedInExample = (word: Word): Word => {
  const pos = examplePos[word.groupWordId ?? word.id];
  return pos ? { ...word, pos } : word;
};
