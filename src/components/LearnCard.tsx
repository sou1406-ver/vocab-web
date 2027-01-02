import type { Word } from "../domain/types";
import { coreItemIds, learningItems } from "../domain/lexicon";
import { useWordDictionary } from "./WordDictionary";
import { ExampleText, Pos, Speak, WordExtras, WordRelations } from "../shared/ui";
import { WordPicture } from "./WordPicture";
import "./learn-card.css";

/** What a first meeting needs: picture, sound, meaning, one sentence. The rest stays one tap away. */
export function LearnCard({ word }: { word: Word }) {
  const dictionary = useWordDictionary(word);
  const [first, second] = word.examples;
  const core = new Set(coreItemIds(word));
  const taught = new Map(learningItems(word).map(({ id, senseId }) => [senseId, id]));
  const senses = (word.lexeme?.senses ?? []).filter(({ id, status }) => status === "reviewed" && id !== word.senseId);
  const later = senses.filter(({ id }) => core.has(taught.get(id) ?? ""));
  const others = [
    ...senses
      .filter((sense) => !later.includes(sense))
      .map(({ pos, meaning, examples }) => ({ pos, meaning, example: examples[0]?.text })),
    ...(word.also ?? []).map(({ pos, meaning }) => ({ pos, meaning, example: undefined })),
  ];
  return (
    <div className="learn-card">
      <header>
        <WordPicture id={word.id} size={72} />
        <div className="word-heading">
          <h2 lang="en">{word.text}</h2>
          <Speak text={word.text} />
        </div>
        <div className="word-meta">
          <Pos pos={word.pos} />
          {word.ipa && <span lang="en">{word.ipa}</span>}
        </div>
        <p className="word-meaning">
          <mark>{word.meaning}</mark>
        </p>
      </header>
      {first && (
        <blockquote>
          <p lang="en">
            <ExampleText text={first.text} target={word.text} />
          </p>
          {first.translation && <footer>{first.translation}</footer>}
        </blockquote>
      )}
      {later.length > 0 && (
        <p className="muted">
          Lượt sau sẽ học thêm nghĩa: <strong>{later.map(({ meaning }) => meaning).join(", ")}</strong>
        </p>
      )}
      {others.length > 0 && (
        <section className="learn-card-others" aria-labelledby="learn-card-others">
          <h3 id="learn-card-others">Nghĩa khác, chỉ cần biết qua</h3>
          <ul>
            {others.map(({ pos, meaning, example }) => (
              <li key={`${pos}:${meaning}`}>
                <Pos pos={pos} /> <strong>{meaning}</strong>
                {example && (
                  <span lang="en">
                    <ExampleText text={example} target={word.text} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <details className="learn-card-more">
        <summary>Xem thêm về từ này</summary>
        <div>
          <p lang="en">{word.definition}</p>
          <WordRelations word={word} />
          {second && (
            <blockquote>
              <p lang="en">
                <ExampleText text={second.text} target={word.text} />
              </p>
              {second.translation && <footer>{second.translation}</footer>}
            </blockquote>
          )}
          <WordExtras word={word} found={dictionary} />
        </div>
      </details>
    </div>
  );
}
