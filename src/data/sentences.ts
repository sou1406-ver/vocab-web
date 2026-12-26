import { shuffleSeeded } from "../domain/random";
import type { ArrangeQuestion, Catalog, ListeningQuestion, Word } from "../domain/types";
import { singleWordMatch } from "../domain/word-match";

const MAX_TILES = 5;
/** Words that lean on the next one, so "to increase" and "the list" are one piece. */
const LEANING =
  /^(?:the|a|an|this|that|these|those|my|your|his|her|its|our|their|to|of|in|on|at|for|with|by|from|as|into|about|was|were|is|are|be|been|has|have|had|will|would|can|could|should|must|may|might|not|very|more|all|every|each)$/i;
const words = (text: string) => text.split(" ").length;
const key = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, "");
const oneSentence = (text: string) => !/[.?!]\s+\S/.test(text) && !text.includes("___");

/**
 * Cuts a sentence into four or five phrases that can only go back one way: small words stay with the word they lean on,
 * "of" and the words around "and"/"or" stay together, and a repeated word is joined to its neighbour.
 */
export function sentenceTiles(sentence: string): string[] | null {
  const tiles = sentence.trim().split(/\s+/);
  const join = (index: number) => tiles.splice(index, 2, `${tiles[index]} ${tiles[index + 1]}`);
  for (let index = 1; index < tiles.length - 1; index++)
    if (/^(?:and|or)$/i.test(tiles[index])) {
      join(index);
      join(index - 1);
      index--;
    }
  for (let index = tiles.length - 2; index >= 0 && tiles.length > 4; index--)
    if (LEANING.test(tiles[index])) join(index);
  for (let index = 1; index < tiles.length && tiles.length > 4; index++) if (/^of /i.test(tiles[index])) join(--index);
  for (;;) {
    const keys = tiles.map(key);
    const repeated = keys.findIndex((item, index) => keys.indexOf(item) !== index);
    if (repeated >= 0) {
      if (tiles.length < 3) return null;
      join(repeated === tiles.length - 1 ? repeated - 1 : repeated);
      continue;
    }
    if (tiles.length <= MAX_TILES) break;
    // Join the shortest neighbours, but keep the natural breaks: after a comma and before a small word.
    const cost = (index: number) =>
      (tiles[index] + tiles[index + 1]).length +
      (/[,;:]$/.test(tiles[index]) ? 40 : 0) +
      (LEANING.test(tiles[index + 1].split(" ")[0]) ? 10 : 0);
    let best = 0;
    for (let index = 1; index < tiles.length - 1; index++) if (cost(index) < cost(best)) best = index;
    join(best);
  }
  return tiles.length >= 4 ? tiles : null;
}

/** Put the shuffled pieces of a book sentence back in order, from its Vietnamese meaning. */
export function makeArrangeQuestions(list: readonly Word[], catalog: Catalog, seed: string): ArrangeQuestion[] {
  return list.flatMap((word): ArrangeQuestion[] => {
    for (const { text, translation } of shuffleSeeded(word.examples, `${seed}:${word.id}:example`)) {
      if (!translation?.trim() || !oneSentence(text) || words(text) > 12) continue;
      const answer = sentenceTiles(text);
      if (!answer) continue;
      let tiles = shuffleSeeded(answer, `${seed}:${word.id}:tiles`);
      if (tiles.every((tile, index) => tile === answer[index])) tiles = [...tiles.slice(1), tiles[0]];
      return [
        {
          kind: "arrange",
          wordId: word.id,
          prompt: translation,
          answer,
          tiles,
          sourceId: `arrange:${word.id}`,
          sourceVersion: catalog.version,
        },
      ];
    }
    return [];
  });
}

/** Hear a whole book sentence, then type the lesson word that is missing from it. */
export function makeListenClozeQuestions(list: readonly Word[], catalog: Catalog, seed: string): ListeningQuestion[] {
  return list.flatMap((word): ListeningQuestion[] => {
    for (const { text, translation } of shuffleSeeded(word.examples, `${seed}:${word.id}:example`)) {
      const match = oneSentence(text) ? singleWordMatch(text, word.text) : null;
      if (!match) continue;
      return [
        {
          kind: "listen-cloze",
          wordId: word.id,
          prompt: `${text.slice(0, match.start)}________${text.slice(match.end)}`,
          answer: text.slice(match.start, match.end),
          options: [],
          sourceId: `listen-cloze:${word.id}`,
          sourceVersion: catalog.version,
          ...(translation?.trim() ? { translation } : {}),
        },
      ];
    }
    return [];
  });
}
