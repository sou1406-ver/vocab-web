import { normalize } from "./catalog";
import type { Word } from "../domain/types";

export interface DictionarySense {
  id: string;
  pos: string;
  meaning: string;
  definition?: string;
  examples?: { text: string; translation: string }[];
  collocations?: { text: string; translation: string }[];
  synonyms?: string[];
  antonyms?: string[];
  topics?: string[];
  usage?: string[];
  /** "book": taught meaning taken from the book. "dictionary": imported and not reviewed by a person yet. */
  origin: "dictionary" | "book";
  status: "draft" | "reviewed";
}
export interface DictionaryEntry {
  id: string;
  text: string;
  ipa?: { us?: string; uk?: string };
  forms?: string[];
  family?: { text: string; pos: string; meaning: string }[];
  senses: DictionarySense[];
}
export interface BookDictionaryWord {
  wordId: string;
  /** Dictionary senses that say the same thing as the meaning taught in the lesson. */
  senseIds: string[];
  entry: DictionaryEntry;
}
export type DictionaryIndex = [text: string, pos: string, meaning: string][];

// Each file is requested once; a failed request is forgotten so the next visit can retry.
const files = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  let file = files.get(path);
  if (!file) {
    file = fetch(`/dictionary/${path}.json`).then((response) => {
      if (!response.ok) throw new Error("Không tải được từ điển.");
      return response.json();
    });
    files.set(path, file);
    file.catch(() => files.delete(path));
  }
  return file as Promise<T>;
}

export const loadLessonDictionary = (bookId: string, lesson: number) =>
  load<{ words: BookDictionaryWord[] }>(`${bookId}/${lesson}`).then(({ words }) => words);
export const loadDictionaryIndex = () => load<{ words: DictionaryIndex }>("index").then(({ words }) => words);
export async function loadDictionaryEntry(text: string) {
  const key = text.trim().toLowerCase();
  if (!/^[a-z]/.test(key)) return undefined;
  const { entries } = await load<{ entries: DictionaryEntry[] }>(key[0]);
  return entries.find((entry) => entry.text.toLowerCase() === key);
}

// A word added by the learner or an admin has no lesson file entry, so it is looked up by spelling.
export async function loadWordDictionary(word: Word, bookId?: string): Promise<BookDictionaryWord | undefined> {
  const id = word.groupWordId ?? word.id;
  if (bookId && word.lesson > 0) {
    const found = (await loadLessonDictionary(bookId, word.lesson).catch(() => [])).find((item) => item.wordId === id);
    if (found) return found;
  }
  const entry = await loadDictionaryEntry(word.text);
  return entry && { wordId: id, senseIds: [], entry };
}

export function splitSenses({ entry, senseIds }: BookDictionaryWord) {
  const taught = senseIds.flatMap((id) => entry.senses.filter((sense) => sense.id === id));
  return { taught, others: entry.senses.filter((sense) => !senseIds.includes(sense.id)) };
}

export function searchDictionary(index: DictionaryIndex, query: string, hidden: ReadonlySet<string>, limit = 8) {
  const search = normalize(query);
  if (search.length < 2) return [];
  return index
    .flatMap((item) => {
      const text = normalize(item[0]);
      if (hidden.has(text)) return [];
      const rank = text === search ? 0 : text.startsWith(search) ? 1 : normalize(item[2]).includes(search) ? 2 : -1;
      return rank < 0 ? [] : [{ item, rank }];
    })
    .sort((a, b) => a.rank - b.rank || a.item[0].length - b.item[0].length || a.item[0].localeCompare(b.item[0]))
    .slice(0, limit)
    .map(({ item }) => item);
}
