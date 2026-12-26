import { shuffleSeeded } from "./random";
import type { Word } from "./types";
import { singleWordMatch } from "./word-match";
import { learningItems } from "./lexicon";
import { distractorPool } from "./distractors";
import { confusableWords, meaningsOverlap, soundsSame } from "./meanings";

export type LearnFlowStep = { group: number } & (
  | { kind: "guess"; wordId: string; prompt: string; target: string; choices: string[]; answer: string }
  | { kind: "card"; wordId: string }
  | { kind: "listen"; wordId: string; choices: string[]; answer: string }
  | { kind: "match"; items: { wordId: string; term: string; meaning: string }[] }
  | { kind: "tiles"; wordId: string; answer: string; tiles: string[] }
  | { kind: "drag"; items: { wordId: string; prompt: string; answer: string; translation?: string }[] }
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
  for (const { text, translation } of word.examples) {
    const match = singleWordMatch(text, word.text);
    if (match && !/_{3,}/.test(text)) return { text, translation, ...match };
  }
}

/** Up to `count` lesson words, in seeded order, whose meanings differ from the word and from each other. */
function otherMeanings(word: Word, all: readonly Word[], seed: string, count: number) {
  const chosen = [word];
  for (const candidate of distractorPool(word, all, {}, seed)) {
    if (chosen.length > count) break;
    if (candidate.meaning.trim() && !chosen.some((other) => meaningsOverlap(other.meaning, candidate.meaning)))
      chosen.push(candidate);
  }
  return chosen.map(({ meaning }) => meaning);
}

/** Spoken forms that sound the same cannot be told apart, so they are never offered together. */
function otherSounds(word: Word, batch: readonly Word[], all: readonly Word[], seed: string, count: number) {
  const chosen = [word];
  const near = shuffleSeeded([...batch], `${seed}:${word.id}:near`);
  for (const candidate of [...near, ...distractorPool(word, all, {}, seed)]) {
    if (chosen.length > count) break;
    if (!chosen.some((other) => soundsSame(other, candidate))) chosen.push(candidate);
  }
  return chosen.map(({ text }) => text);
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
      const choices = otherMeanings(word, all, seed, 3);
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
      const choices = otherSounds(word, batch, all, seed, 2);
      if (choices.length === 3)
        steps.push({
          kind: "listen",
          group,
          wordId: word.id,
          choices: shuffleSeeded(choices, `${seed}:${word.id}:listen`),
          answer: word.text,
        });
    }
    const distinct = batch.filter(
      (word, index) => !batch.slice(0, index).some((other) => meaningsOverlap(other.meaning, word.meaning)),
    );
    if (distinct.length > 1)
      steps.push({
        kind: "match",
        group,
        items: distinct.map(({ id, text, meaning }) => ({ wordId: id, term: text, meaning })),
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
      .filter((word, index, rest) => !rest.slice(0, index).some((other) => confusableWords(other, word)))
      .flatMap((word) => {
        const example = exampleFor(word);
        return example
          ? [
              {
                wordId: word.id,
                answer: word.text,
                prompt: `${example.text.slice(0, example.start)}___${example.text.slice(example.end)}`,
                ...(example.translation ? { translation: example.translation } : {}),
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
