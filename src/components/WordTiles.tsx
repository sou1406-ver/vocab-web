import type { Word } from "../domain/types";
import { WordPicture } from "./WordPicture";

/** The words of a round at a glance: picture above, word below. */
export function WordTiles({ words }: { words: readonly Word[] }) {
  return (
    <ul className="word-tiles">
      {words.map(({ id, text }) => (
        <li key={id}>
          <WordPicture id={id} size={30} />
          <span lang="en">{text}</span>
        </li>
      ))}
    </ul>
  );
}
