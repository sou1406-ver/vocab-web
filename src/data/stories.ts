import list from "../../content/books/toeic-600/stories.json";
import { otherMeanings, typedQuestions } from "../domain/learn-flow";
import { studyWords } from "../domain/lexicon";
import { shuffleSeeded } from "../domain/random";
import { storyIndex } from "../domain/story";
import type { Question, Snapshot, Word } from "../domain/types";
import { wordsById, type Book } from "./catalog";
import { reviewSentences } from "./review-sentences";

export interface StoryWord {
  word: Word;
  /** The word as it stands in the passage. */
  form: string;
  /** What in the passage gives the meaning away. */
  why: string;
}
export type StoryPart = string | StoryWord;
export interface Story {
  title: string;
  scene: string;
  translation: string;
  parts: StoryPart[];
  words: StoryWord[];
}

export const STORY_REVIEW = 3;

function read({ title, scene, text, translation, words }: (typeof list)[number]): Story {
  const parts = text.split(/(\{[^}]+\})/).map((part): StoryPart => {
    const [, id, form] = /^\{([^|]+)\|([^}]+)\}$/.exec(part) ?? [];
    return id ? { word: wordsById.get(id)!, form, why: words.find(({ wordId }) => wordId === id)!.why } : part;
  });
  return { title, scene, translation, parts, words: parts.filter((part) => typeof part !== "string") };
}

export const stories: readonly Story[] = list.map(read);
export const storyFor = (day: string) => stories[storyIndex(day, stories.length)];

export const storyChoices = (word: Word, book: Book, seed: string) =>
  shuffleSeeded(otherMeanings(word, book.catalog.words, seed, 3), `${seed}:${word.id}:story`);

/** The sentence around a word of the passage, with its own blank and the other words written out. */
export function storyQuestion(story: Story, target: StoryWord): Question {
  const text = story.parts
    .map((part) => (typeof part === "string" ? part : part === target ? "________" : part.form))
    .join("");
  const sentence = text.match(/[^.!?]*_{8}[^.!?]*[.!?]?/)![0].trim();
  return { kind: "cloze", wordId: target.word.id, prompt: sentence, answer: target.form, options: [] };
}

/** Words studied before, the ones due first, each in a sentence to complete. */
export function storyReview(story: Story, book: Book, snapshot: Snapshot): Question[] {
  const skip = new Set(story.words.map(({ word }) => word.id));
  const old = studyWords(book.catalog.words)
    .filter(({ id, groupWordId }) => snapshot.progress[id]?.tested && !skip.has(groupWordId ?? id))
    .sort((a, b) => snapshot.progress[a.id].dueAt - snapshot.progress[b.id].dueAt || a.id.localeCompare(b.id))
    .filter((word, index, all) => all.findIndex((other) => other.text === word.text) === index)
    .slice(0, STORY_REVIEW);
  const sentences = Object.fromEntries(
    old.map(({ id, groupWordId }) => {
      const head = groupWordId ?? id;
      return [head, reviewSentences(head).map(({ en, vi }) => ({ text: en, translation: vi }))];
    }),
  );
  return typedQuestions(old, { sentences });
}
