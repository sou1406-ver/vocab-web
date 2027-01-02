import { useEffect, useRef, useState } from "react";
import type { Word } from "../domain/types";
import { posLabel } from "../domain/pos";
import { speak } from "../lib/speech";
import { WordPicture } from "./WordPicture";
import { Icon } from "../shared/ui";

/** Turn each card over after trying to remember it. A card marked "Chưa thuộc" goes to the back and comes round again. */
export function FlashCards({
  words,
  busy,
  canSpeakEnglish,
  onDone,
}: {
  words: readonly Word[];
  busy: boolean;
  canSpeakEnglish: boolean;
  onDone: (missedIds: string[]) => void;
}) {
  const [deck, setDeck] = useState(() => words.map(({ id }) => id));
  const [open, setOpen] = useState(false);
  const [missed, setMissed] = useState<string[]>([]);
  const main = useRef<HTMLButtonElement>(null);
  const word = words.find(({ id }) => id === deck[0]);
  useEffect(() => main.current?.focus({ preventScroll: true }), [open, deck]);
  const again = () => {
    setMissed((ids) => (ids.includes(deck[0]) ? ids : [...ids, deck[0]]));
    setDeck((ids) => [...ids.slice(1), ids[0]]);
    setOpen(false);
  };
  const known = () => {
    if (deck.length <= 1) return onDone(missed);
    setDeck((ids) => ids.slice(1));
    setOpen(false);
  };
  if (!word)
    return (
      <button type="button" className="button primary" disabled={busy} onClick={() => onDone(missed)}>
        Tiếp tục
      </button>
    );
  const example = word.examples[0];
  return (
    <div className="learn-activity">
      <p className="muted" role="status">
        Còn {deck.length} thẻ. Thẻ chưa thuộc sẽ quay lại sau.
      </p>
      <div className={`flash-card${open ? " is-back" : ""}`} onClick={() => setOpen(!open)}>
        {open ? (
          <>
            <WordPicture id={word.id} size={64} />
            <strong>{word.meaning}</strong>
            <span className="muted">
              <span lang="en">{word.text}</span> · {posLabel(word.pos)}
            </span>
            {example && <span lang="en">{example.text}</span>}
            {example?.translation && <span className="muted">{example.translation}</span>}
          </>
        ) : (
          <>
            <strong lang="en">{word.text}</strong>
            <span className="muted">{posLabel(word.pos)}</span>
          </>
        )}
      </div>
      {open ? (
        <div className="flash-actions">
          <button type="button" className="button secondary" disabled={busy} onClick={again}>
            Chưa thuộc
          </button>
          <button ref={main} type="button" className="button primary" disabled={busy} onClick={known}>
            Đã thuộc
          </button>
        </div>
      ) : (
        <div className={canSpeakEnglish ? "flash-actions" : "learn-actions"}>
          {canSpeakEnglish && (
            <button type="button" className="button secondary" onClick={() => speak(word.text)}>
              <Icon name="sound" size={18} /> Phát âm
            </button>
          )}
          <button ref={main} type="button" className="button primary" onClick={() => setOpen(true)}>
            Lật thẻ
          </button>
        </div>
      )}
    </div>
  );
}
