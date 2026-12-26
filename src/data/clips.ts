import beginnerClips from "../../content/books/mat-goc/clips.json";
import toeicClips from "../../content/books/toeic-600/clips.json";
import type { GuessLines } from "../domain/learn-flow";
import type { Word } from "../domain/types";

export interface Clip {
  wordId: string;
  /** YouTube video ID; start and end are seconds in that video. */
  video: string;
  start: number;
  end: number;
  /** The word as it is said in the line. */
  form: string;
  source: string;
  scene: string;
  line: { en: string; vi: string };
  clue: string;
  status: string;
}

const clips = new Map<string, Clip>([...toeicClips, ...beginnerClips].map((clip) => [clip.wordId, clip]));

export const clipFor = (word: Pick<Word, "id" | "groupWordId"> | undefined) =>
  word && clips.get(word.groupWordId ?? word.id);

export const clipLines = (words: readonly Word[]): GuessLines =>
  Object.fromEntries(
    words.flatMap((word) => {
      const clip = clipFor(word);
      return clip ? [[clip.wordId, { text: clip.line.en, target: clip.form }]] : [];
    }),
  );
