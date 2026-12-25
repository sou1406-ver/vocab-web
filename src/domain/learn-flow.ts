import { shuffleSeeded } from "./random";
import type { Word } from "./types";
import { singleWordMatch } from "./word-match";
import { learningItems } from "./lexicon";

export type LearnFlowStep = { group: number } & (
  | { kind: "guess"; wordId: string; prompt: string; target: string; choices: string[]; answer: string }
  | { kind: "card"; wordId: string }
  | { kind: "listen"; wordId: string; choices: string[]; answer: string }
  | { kind: "match"; items: { wordId: string; term: string; meaning: string }[] }
  | { kind: "tiles"; wordId: string; answer: string; tiles: string[] }
  | { kind: "drag"; items: { wordId: string; prompt: string; answer: string }[] }
  | { kind: "arrange"; wordId: string; answer: string[]; tiles: string[] }
  | { kind: "speak"; wordId: string; answer: string }
);

export interface LearnFlow {
  steps: LearnFlowStep[];
  index: number;
  missedIds: string[];
  guess?: string;
}

/** Lines that replace the book sentence in the guess step, keyed by catalog word ID. */
export type GuessLines = Readonly<Record<string, { text: string; target: string }>>;

export function firstLearnSense(word: Word): Word {
  const items = learningItems(word);
  return (
    items.find((item) => item.lexeme?.senses.some((sense) => sense.id === item.senseId && sense.rank === "primary")) ??
    items[0] ??
    word
  );
}

function exampleFor(word: Word) {
  for (const { text } of word.examples) {
    const match = singleWordMatch(text, word.text);
    if (match && !/_{3,}/.test(text)) return { text, ...match };
  }
}

export function makeLearnFlow(
  words: readonly Word[],
  all: readonly Word[],
  seed: string,
  short = false,
  speaking = true,
  lines: GuessLines = {},
): LearnFlow {
  const steps: LearnFlowStep[] = [];
  for (let offset = 0; offset < words.length; offset += 5) {
    const group = offset / 5;
    const batch = words.slice(offset, offset + 5);
    for (const word of batch) {
      const example = exampleFor(word);
      const line = lines[word.groupWordId ?? word.id] ?? (example && { text: example.text, target: word.text });
      const choices = [
        ...new Set([word.meaning, ...all.filter((item) => item.lesson === word.lesson).map((item) => item.meaning)]),
      ].slice(0, 4);
      if (line && choices.length === 4)
        steps.push({
          kind: "guess",
          group,
          wordId: word.id,
          target: line.target,
          prompt: line.text,
          choices: shuffleSeeded(choices, `${seed}:${word.id}:guess`),
          answer: word.meaning,
        });
      steps.push({ kind: "card", group, wordId: word.id });
    }
    for (const word of batch) {
      const choices = [
        ...new Set([
          word.text,
          ...batch.map((item) => item.text),
          ...all.filter((item) => item.lesson === word.lesson).map((item) => item.text),
        ]),
      ].slice(0, 3);
      if (choices.length === 3)
        steps.push({
          kind: "listen",
          group,
          wordId: word.id,
          choices: shuffleSeeded(choices, `${seed}:${word.id}:listen`),
          answer: word.text,
        });
    }
    if (batch.length > 1 && new Set(batch.map(({ meaning }) => meaning)).size === batch.length)
      steps.push({
        kind: "match",
        group,
        items: batch.map(({ id, text, meaning }) => ({ wordId: id, term: text, meaning })),
      });
    const first = batch[0];
    steps.push({
      kind: "tiles",
      group,
      wordId: first.id,
      answer: first.text,
      tiles: shuffleSeeded(Array.from(first.text), `${seed}:${group}:tiles`),
    });
    const drag = batch
      .slice(1)
      .flatMap((word) => {
        const example = exampleFor(word);
        return example
          ? [
              {
                wordId: word.id,
                answer: word.text,
                prompt: `${example.text.slice(0, example.start)}___${example.text.slice(example.end)}`,
              },
            ]
          : [];
      })
      .slice(0, 3);
    if (!short && drag.length >= 2) steps.push({ kind: "drag", group, items: drag });
    for (const word of [...batch].reverse()) {
      const example = exampleFor(word);
      const tokens = example?.text.trim().split(/\s+/) ?? [];
      if (tokens.length < 4) continue;
      const count = Math.min(6, tokens.length);
      const answer = Array.from({ length: count }, (_, index) =>
        tokens
          .slice(Math.floor((index * tokens.length) / count), Math.floor(((index + 1) * tokens.length) / count))
          .join(" "),
      );
      if (new Set(answer).size < answer.length) continue;
      steps.push({
        kind: "arrange",
        group,
        wordId: word.id,
        answer,
        tiles: shuffleSeeded(answer, `${seed}:${group}:arrange`),
      });
      break;
    }
    if (!short && speaking) {
      const word = batch[1] ?? first;
      steps.push({ kind: "speak", group, wordId: word.id, answer: word.text });
    }
  }
  return { steps, index: 0, missedIds: [] };
}
