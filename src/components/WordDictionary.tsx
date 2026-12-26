"use client";
import { useEffect, useId, useState } from "react";
import { bookOfWord } from "../data/catalog";
import {
  loadDictionaryEntry,
  loadWordDictionary,
  splitSenses,
  type BookDictionaryWord,
  type DictionaryEntry,
  type DictionaryIndex,
  type DictionarySense,
} from "../data/dictionary";
import type { Word } from "../domain/types";
import { posLabel } from "../domain/pos";
import { singleWordMatch } from "../domain/word-match";

const pairKey = ({ text }: { text: string }) => text.toLowerCase();

export function Sense({ sense }: { sense: DictionarySense }) {
  return (
    <section className="lookup-sense">
      <div className="sense-label">
        <span className="pos" data-pos={sense.pos}>
          {posLabel(sense.pos)}
        </span>
      </div>
      <h3>{sense.meaning}</h3>
      {sense.definition && (
        <p className="muted" lang="en">
          {sense.definition}
        </p>
      )}
      {sense.examples?.slice(0, 2).map((example) => (
        <blockquote key={example.text}>
          <p lang="en">{example.text}</p>
          <footer>{example.translation}</footer>
        </blockquote>
      ))}
      {sense.collocations?.map((item) => (
        <p className="sense-patterns" key={item.text}>
          <span lang="en">{item.text}</span> · {item.translation}
        </p>
      ))}
    </section>
  );
}

function Target({ text, target }: { text: string; target: string }) {
  const match = singleWordMatch(text, target);
  if (!match) return text;
  return (
    <>
      {text.slice(0, match.start)}
      <mark className="ui-example-target">{text.slice(match.start, match.end)}</mark>
      {text.slice(match.end)}
    </>
  );
}

function DraftNote() {
  return <p className="muted dictionary-note">Từ điển tham khảo, ví dụ do AI viết và chưa có người duyệt.</p>;
}

export function useWordDictionary(word: Word) {
  const [found, setFound] = useState<{ id: string; item?: BookDictionaryWord }>();
  useEffect(() => {
    let current = true;
    void loadWordDictionary(word, bookOfWord(word.id)?.id)
      .then((item) => current && setFound({ id: word.id, item }))
      .catch(() => {
        /* The card stays usable without the optional dictionary. */
      });
    return () => {
      current = false;
    };
  }, [word]);
  return found?.id === word.id ? found.item : undefined;
}

/** Common phrases and other meanings from the shared dictionary. Reading them never changes progress. */
export function WordDictionary({
  word,
  found,
  showOthers,
}: {
  word: Word;
  found: BookDictionaryWord | undefined;
  showOthers: boolean;
}) {
  if (!found) return null;
  const { taught, others } = splitSenses(found);
  const collocations = [
    ...new Map(taught.flatMap((sense) => sense.collocations ?? []).map((item) => [pairKey(item), item])).values(),
  ];
  const known = new Set(word.examples.map(pairKey));
  const examples = taught.flatMap((sense) => sense.examples ?? []).filter((item) => !known.has(pairKey(item)));
  const extra = showOthers && !word.lexeme ? others : [];
  if (!collocations.length && !extra.length && !(showOthers && examples.length)) return null;
  return (
    <section className="word-dictionary" aria-label="Từ điển">
      {collocations.length > 0 && (
        <>
          <h3>Cụm hay gặp</h3>
          <ul>
            {collocations.map((item) => (
              <li key={item.text}>
                <strong className="word-phrase" lang="en">
                  {item.text}
                </strong>{" "}
                <span className="muted">{item.translation}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {showOthers && examples.length > 0 && (
        <>
          <h3>Ví dụ ngắn</h3>
          {examples.map((example) => (
            <blockquote key={example.text}>
              <p lang="en">
                <Target text={example.text} target={word.text} />
              </p>
              <footer>{example.translation}</footer>
            </blockquote>
          ))}
        </>
      )}
      {extra.length > 0 && (
        <details className="word-other-senses">
          <summary>Nghĩa khác trong từ điển · {extra.length} nghĩa</summary>
          {extra.map((sense) => (
            <Sense key={sense.id} sense={sense} />
          ))}
        </details>
      )}
      {showOthers && <DraftNote />}
    </section>
  );
}

/** Dictionary words outside the book, opened one at a time from the library search. */
export function DictionaryResults({ items }: { items: DictionaryIndex }) {
  const title = useId();
  return (
    <section className="library-book-lookup" aria-labelledby={title}>
      <h2 id={title}>Trong từ điển</h2>
      <DraftNote />
      {items.map(([text, pos, meaning]) => (
        <DictionaryResult key={text} text={text} pos={pos} meaning={meaning} />
      ))}
    </section>
  );
}

function DictionaryResult({ text, pos, meaning }: { text: string; pos: string; meaning: string }) {
  const [entry, setEntry] = useState<DictionaryEntry>();
  const [failed, setFailed] = useState(false);
  const open = () => {
    if (entry) return;
    setFailed(false);
    loadDictionaryEntry(text).then(setEntry, () => setFailed(true));
  };
  return (
    <details className="dictionary-result" onToggle={(event) => event.currentTarget.open && open()}>
      <summary>
        <strong lang="en">{text}</strong>
        <span className="pos" data-pos={pos}>
          {posLabel(pos)}
        </span>
        <span>{meaning}</span>
      </summary>
      {failed && <p role="alert">Không tải được từ này. Đóng rồi mở lại để thử tiếp.</p>}
      {entry && (
        <>
          {entry.ipa?.us && (
            <p className="muted">
              Mỹ <span lang="en">{entry.ipa.us}</span>
              {entry.ipa.uk && (
                <>
                  {" · Anh "}
                  <span lang="en">{entry.ipa.uk}</span>
                </>
              )}
            </p>
          )}
          {entry.senses.map((sense) => (
            <Sense key={sense.id} sense={sense} />
          ))}
        </>
      )}
    </details>
  );
}
