import films from "../../content/books/toeic-600/dictation-films.json";
import part5 from "../../content/books/toeic-600/part5.json";
import reviews from "../../content/books/toeic-600/review-sentences.json";
import { DAILY_SIZE } from "../domain/daily";
import { firstLearnSense } from "../domain/learn-flow";
import { normalizeAnswer } from "../domain/learning";
import { shuffleSeeded } from "../domain/random";
import type { ClozeChoiceQuestion, ListeningQuestion, Snapshot, Word } from "../domain/types";
import { singleWordMatch } from "../domain/word-match";
import type { Book } from "./catalog";
import { clipFor } from "./clips";
import { loadClozeLesson } from "./cloze";
import { LISTEN_PROMPTS } from "./listening";

const OWN_VERSION = "daily-1";
const FILM_LINES = 2;
const LONGEST_LINE = 16;

export interface Part5Item {
  question: ClozeChoiceQuestion;
  /** Our own questions explain the answer. Questions from the lesson packs show the word family instead. */
  why?: string;
  vi?: string;
}
export interface Blank {
  start: number;
  end: number;
}
export interface DictationItem {
  sourceId: string;
  wordId: string;
  en: string;
  vi: string;
  /** In reading order. `target` is the index of the blank holding the lesson word. */
  blanks: Blank[];
  target: number;
  film?: { file: string; start: number; end: number; scene: string; source: string };
}

const studied = (snapshot: Snapshot, word: Word) => Boolean(snapshot.progress[firstLearnSense(word).id]?.tested);

/** Least-seen first, then words already studied, then nearby lessons. One item per word. */
function pick<T>(
  items: readonly T[],
  count: number,
  seed: string,
  snapshot: Snapshot,
  tierOf: (wordId: string) => number,
  describe: (item: T) => { wordId: string; sourceId: string; own?: boolean },
  taken: Set<string>,
): T[] {
  const seen = new Map<string, number>();
  for (const { sourceQuestionId: id } of snapshot.events) if (id) seen.set(id, (seen.get(id) ?? 0) + 1);
  const ranked = shuffleSeeded(items, seed)
    .map((item) => {
      const { wordId, sourceId, own } = describe(item);
      return { item, wordId, rank: [seen.get(sourceId) ?? 0, tierOf(wordId), own ? 0 : 1] };
    })
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2]);
  const chosen: T[] = [];
  for (const { item, wordId } of ranked) {
    if (chosen.length === count) break;
    if (taken.has(wordId)) continue;
    taken.add(wordId);
    chosen.push(item);
  }
  return chosen;
}

/** Up to three lessons to draw from: studied ones first, then the lesson the learner is on. */
export function dailyLessons(book: Book, snapshot: Snapshot, seed: string): number[] {
  const { lessons, words } = book.catalog;
  const isStudied = new Set(words.filter((word) => studied(snapshot, word)).map(({ lesson }) => lesson));
  const current = lessons.find(({ id }) => words.some((word) => word.lesson === id && !studied(snapshot, word)));
  const known = shuffleSeeded(
    lessons.map(({ id }) => id).filter((id) => isStudied.has(id)),
    `${seed}:lessons`,
  );
  return [...new Set([...known, ...(current ? [current.id] : [])])].slice(0, 3);
}

function tiers(book: Book, snapshot: Snapshot, lessons: readonly number[]) {
  const byId = new Map(book.catalog.words.map((word) => [word.id, word]));
  return (wordId: string) => {
    const word = byId.get(wordId);
    return word && studied(snapshot, word) ? 0 : word && lessons.includes(word.lesson) ? 1 : 2;
  };
}

export async function loadPart5Pool(book: Book, lessons: readonly number[]): Promise<Part5Item[]> {
  const own = part5.map(({ id, wordId, prompt, options, answer, vi, why }) => ({
    question: {
      kind: "cloze-choice" as const,
      wordId,
      prompt,
      options,
      answer,
      sourceId: `daily:part5:${id}`,
      sourceVersion: OWN_VERSION,
    },
    vi,
    why,
  }));
  // A lesson pack that cannot be loaded only makes the choice smaller; our own questions always fill the set.
  const packs = await Promise.all(lessons.map((lesson) => loadClozeLesson(book, lesson).catch(() => [])));
  return [...own, ...packs.flat().flatMap((question) => (question.kind === "word-form-choice" ? [{ question }] : []))];
}

export function pickPart5(
  pool: readonly Part5Item[],
  book: Book,
  snapshot: Snapshot,
  lessons: readonly number[],
  seed: string,
): Part5Item[] {
  return pick(
    pool,
    DAILY_SIZE,
    seed,
    snapshot,
    tiers(book, snapshot, lessons),
    ({ question, why }) => ({ wordId: question.wordId, sourceId: question.sourceId, own: Boolean(why) }),
    new Set(),
  ).map((item) => ({
    ...item,
    question: {
      ...item.question,
      options: shuffleSeeded(item.question.options, `${seed}:${item.question.sourceId}`),
    },
  }));
}

/** Blanks the lesson word and one or two ordinary words that are not next to another blank. */
export function blanksFor(en: string, target: string, seed: string): Pick<DictationItem, "blanks" | "target"> | null {
  const main = singleWordMatch(en, target);
  if (!main) return null;
  const words = [...en.matchAll(/[\p{L}\p{N}'’-]+/gu)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    text: match[0],
  }));
  const extra = words.length < 8 ? 1 : 2;
  const used = words.flatMap(({ start, end }, index) => (start < main.end && end > main.start ? [index] : []));
  const blanks: Blank[] = [main];
  for (const { word, index } of shuffleSeeded(
    words.map((word, index) => ({ word, index })),
    seed,
  )) {
    if (blanks.length > extra) break;
    if (!/^\p{Ll}{4,}$/u.test(word.text) || used.some((other) => Math.abs(other - index) < 2)) continue;
    used.push(index);
    blanks.push({ start: word.start, end: word.end });
  }
  blanks.sort((a, b) => a.start - b.start);
  return { blanks, target: blanks.indexOf(main) };
}

export function dictationPool(book: Book, seed: string) {
  const byId = new Map(book.catalog.words.map((word) => [word.id, word]));
  const film = films.flatMap(({ wordId, file }): DictationItem[] => {
    const word = byId.get(wordId);
    const clip = clipFor(word);
    const sourceId = `daily:film:${wordId}`;
    const blanks = clip && blanksFor(clip.line.en, clip.form, `${seed}:${sourceId}`);
    if (!clip || !blanks) return [];
    const { start, end, scene, source, line } = clip;
    return [{ sourceId, wordId, ...line, ...blanks, film: { file, start, end, scene, source } }];
  });
  const extra = new Map(reviews.map((item) => [item.wordId, item.sentences]));
  const spoken = book.catalog.words.flatMap((word) =>
    [
      ...(extra.get(word.id) ?? []),
      ...word.examples.map(({ text, translation }) => ({ en: text, vi: translation ?? "" })),
    ].flatMap(({ en, vi }, index): DictationItem[] => {
      const sourceId = `daily:say:${word.id}:${index}`;
      if (en.split(/\s+/).length > LONGEST_LINE) return [];
      const blanks = blanksFor(en, word.text, `${seed}:${sourceId}`);
      return blanks ? [{ sourceId, wordId: word.id, en, vi, ...blanks }] : [];
    }),
  );
  return { film, spoken };
}

export function pickDictation(
  book: Book,
  snapshot: Snapshot,
  lessons: readonly number[],
  seed: string,
): DictationItem[] {
  const { film, spoken } = dictationPool(book, seed);
  const tierOf = tiers(book, snapshot, lessons);
  const taken = new Set<string>();
  const choose = (items: DictationItem[], count: number, part: string) =>
    pick(items, count, `${seed}:${part}`, snapshot, tierOf, (item) => item, taken);
  const [first, ...others] = choose(film, FILM_LINES, "film");
  const says = choose(spoken, DAILY_SIZE - FILM_LINES, "say");
  return [first, ...says.slice(0, 2), ...others, ...says.slice(2)].filter(Boolean);
}

export const blankText = ({ en, blanks }: Pick<DictationItem, "en" | "blanks">) =>
  blanks.map(({ start, end }) => en.slice(start, end));

const plain = (text: string) => normalizeAnswer(text.replace(/’/g, "'"));
export const checkBlanks = (item: DictationItem, input: readonly string[]) =>
  blankText(item).map((answer, index) => plain(input[index] ?? "") === plain(answer));

export function dictationQuestion(item: DictationItem): ListeningQuestion {
  return {
    kind: "listen-type",
    wordId: item.wordId,
    prompt: LISTEN_PROMPTS["listen-type"],
    answer: blankText(item)[item.target],
    options: [],
    sourceId: item.sourceId,
    sourceVersion: OWN_VERSION,
  };
}
