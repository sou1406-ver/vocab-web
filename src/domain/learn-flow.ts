import { shuffleSeeded } from "./random";
import type { Question, Snapshot, Word } from "./types";
import { inflectedWordMatch, singleWordMatch } from "./word-match";
import { coreItems, learningItems } from "./lexicon";
import { distractorPool } from "./distractors";
import { confusableWords, meaningsOverlap } from "./meanings";

export type LearnFlowStep = { group: number } & (
  | { kind: "guess"; wordId: string; prompt: string; target: string; choices: string[]; answer: string }
  | { kind: "card"; wordId: string }
  | { kind: "choose"; wordId: string; prompt: string; choices: string[]; answer: string; translation?: string }
  | { kind: "hear"; wordId: string; text: string; choices: string[]; answer: string }
  | { kind: "flash"; items: { wordId: string }[] }
  // Steps of the flow used until 27/12/2026. No new round has them; a round saved before that can still be finished.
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
export interface Sentence {
  text: string;
  translation?: string;
}
/** What a lesson round can use besides the words themselves, all keyed by catalog word ID. */
export interface LearnMaterial {
  lines?: GuessLines;
  sentences?: Readonly<Record<string, readonly Sentence[]>>;
  /** Typed questions asked after every word has been typed once: verb forms, a sentence to listen to. */
  extras?: readonly Question[];
}

export function firstLearnSense(word: Word): Word {
  const items = learningItems(word);
  return (
    items.find((item) => item.lexeme?.senses.some((sense) => sense.id === item.senseId && sense.rank === "primary")) ??
    items[0] ??
    word
  );
}

/** A word with several common meanings is learned one meaning per round: the main one, then those still untested. */
export function nextLearnSense(word: Word, { progress, events }: Pick<Snapshot, "progress" | "events">): Word {
  if (!word.learningItems) return word;
  const first = firstLearnSense(word);
  const items = [first, ...coreItems(word).filter(({ id }) => id !== first.id)];
  const missed = events.findLast((event) => !event.correct && items.some(({ id }) => id === event.wordId))?.wordId;
  return items.find(({ id }) => !progress[id]?.tested) ?? items.find(({ id }) => id === missed) ?? first;
}

/** Sentences that hold the word exactly once: the book's own first, then the ones written for later meetings. */
function sentencesFor(word: Word, extra: readonly Sentence[] = []) {
  return [...word.examples, ...extra].flatMap(({ text, translation }) => {
    const match = singleWordMatch(text, word.text);
    return match && !/_{3,}/.test(text) ? [{ text, translation, ...match }] : [];
  });
}

/** Up to `count` lesson words, in seeded order, whose meanings differ from the word and from each other. */
export function otherMeanings(word: Word, all: readonly Word[], seed: string, count: number) {
  const chosen = [word];
  for (const candidate of distractorPool(word, all, {}, seed)) {
    if (chosen.length > count) break;
    if (candidate.meaning.trim() && !chosen.some((other) => meaningsOverlap(other.meaning, candidate.meaning)))
      chosen.push(candidate);
  }
  return chosen.map(({ meaning }) => meaning);
}

/** The guess may show "abided by", which keeps the sentence with the plain word for the questions that ask for it. */
function guessLine(word: Word) {
  for (const { text } of word.examples) {
    const match = singleWordMatch(text, word.text) ? null : inflectedWordMatch(text, word.text, word.pos);
    if (match) return { text, target: text.slice(match.start, match.end) };
  }
  const [first] = sentencesFor(word);
  return first && { text: first.text, target: word.text };
}

/** Sentence choices: words of the same round first, never two that could both fill the blank. */
function otherWords(word: Word, batch: readonly Word[], all: readonly Word[], seed: string, count: number) {
  const chosen = [word];
  const near = shuffleSeeded([...batch], `${seed}:${word.id}:near`);
  for (const candidate of [...near, ...distractorPool(word, all, {}, seed)]) {
    if (chosen.length > count) break;
    if (!chosen.some((other) => other.text === candidate.text || confusableWords(other, candidate)))
      chosen.push(candidate);
  }
  return chosen.map(({ text }) => text);
}

/**
 * Two stages for every five words. "Đoán và gặp từ": each word is guessed in a sentence before its card opens, and
 * checks on earlier words come in between, never right after a word's own card. "Flashcard": turn over all five.
 * The third stage, "Gõ lại", is the round's typed questions.
 */
export function makeLearnFlow(
  words: readonly Word[],
  all: readonly Word[],
  seed: string,
  short = false,
  { lines = {}, sentences = {} }: LearnMaterial = {},
): LearnFlow {
  const steps: LearnFlowStep[] = [];
  for (let offset = 0; offset < words.length; offset += 5) {
    const group = offset / 5;
    const batch = words.slice(offset, offset + 5);
    const check = (word: Word, byEar = false) => {
      const line = lines[word.id] ?? guessLine(word);
      const found = sentencesFor(word, sentences[word.id]);
      const fresh = found.filter(({ text }) => text !== line?.text);
      // A word with one plain sentence keeps it for typing, so its check is by ear.
      const second = found.length > 1 ? fresh[0] : undefined;
      const options = second && !byEar ? otherWords(word, batch, all, seed, 3) : [];
      if (second && options.length === 4) {
        steps.push({
          kind: "choose",
          group,
          wordId: word.id,
          prompt: `${second.text.slice(0, second.start)}___${second.text.slice(second.end)}`,
          choices: shuffleSeeded(options, `${seed}:${word.id}:choose`),
          answer: word.text,
          ...(second.translation ? { translation: second.translation } : {}),
        });
        return;
      }
      const choices = otherMeanings(word, all, seed, 3);
      if (choices.length > 1)
        steps.push({
          kind: "hear",
          group,
          wordId: word.id,
          text: word.text,
          choices: shuffleSeeded(choices, `${seed}:${word.id}:hear`),
          answer: word.meaning,
        });
    };
    for (const [index, word] of batch.entries()) {
      const line = lines[word.id] ?? guessLine(word);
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
      if (index) check(batch[index - 1]);
    }
    if (batch.length > 2) {
      // The first word was checked long ago by now, so it also keeps the last word away from its own card.
      if (!short) check(batch[0], true);
      check(batch[batch.length - 1]);
    }
    steps.push({ kind: "flash", group, items: batch.map(({ id }) => ({ wordId: id })) });
  }
  return { steps, index: 0, missedIds: [] };
}

/** One typed question per word, in a sentence other than the one just used to choose a word. */
export function typedQuestions(words: readonly Word[], { sentences = {} }: LearnMaterial = {}): Question[] {
  return words.map((word): Question => {
    const found = sentencesFor(word, sentences[word.id]);
    const sentence = found[2] ?? found[0];
    const base = { wordId: word.id, answer: word.text, options: [] as [] };
    return sentence
      ? {
          ...base,
          kind: "cloze",
          prompt: `${sentence.text.slice(0, sentence.start)}________${sentence.text.slice(sentence.end)}`,
        }
      : { ...base, kind: "recall", prompt: word.meaning };
  });
}

/** The learner already knows this word: the rest of its steps go away and only its typed question stays. */
export function withoutWord(flow: LearnFlow, wordId: string): LearnFlow {
  const next = flow.index + 1;
  const rest = flow.steps.slice(next).flatMap((step): LearnFlowStep[] => {
    if (step.kind !== "flash") return "wordId" in step && step.wordId === wordId ? [] : [step];
    const items = step.items.filter((item) => item.wordId !== wordId);
    return items.length ? [{ ...step, items }] : [];
  });
  return { steps: [...flow.steps.slice(0, next), ...rest], index: next, missedIds: flow.missedIds };
}
