import { posLabel } from "../domain/pos";
import { ChevronDown } from "@/shared/icons";
import { useEffect, useState } from "react";
import { Chip, ExampleText, Speak } from "../shared/ui";
import type { Word } from "../domain/types";
import { pickDailyWord } from "./learning-highlights";
import { useApp } from "../state/provider";
import { setWordSaved } from "../domain/personal";

export function DailyWord({
  day,
  storageKey,
  words,
  dueIds,
  onPractice,
}: {
  day: string;
  storageKey: string;
  words: Word[];
  dueIds: readonly string[];
  onPractice: (word: Word) => void;
}) {
  const { data, busy, change } = useApp();
  const [selectedId] = useState(() => {
    let savedId: string | undefined;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved?.startsWith(`${day}:`)) savedId = saved.slice(day.length + 1);
    } catch {
      // Stay usable when browser storage is disabled.
    }
    return pickDailyWord(words, dueIds, day, savedId)?.id;
  });
  const word = words.find(({ id }) => id === selectedId);
  const example = word?.examples[0];
  useEffect(() => {
    if (!selectedId) return;
    try {
      localStorage.setItem(storageKey, `${day}:${selectedId}`);
    } catch {
      // The selected word stays in memory while the card is mounted.
    }
  }, [day, selectedId, storageKey]);
  if (!word) return null;
  const saved = (data.savedWords ?? []).includes(word.id);
  return (
    <section className="panel daily-word" aria-labelledby="daily-word-heading">
      <div className="daily-word-summary">
        <h2 id="daily-word-heading">Từ của hôm nay</h2>
        <div className="daily-word-line">
          <strong className="daily-word-term" lang="en">
            {word.text}
          </strong>
          <Speak text={word.text} />
        </div>
        <p className="daily-word-details muted">
          <span>{word.ipa}</span>
          <Chip>
            {posLabel(word.pos)}
            {word.lesson > 0 && ` · Bài ${word.lesson}`}
          </Chip>
        </p>
        <p>{word.meaning}</p>
      </div>
      {example && (
        <div className="daily-word-example">
          <p lang="en">
            <ExampleText text={example.text} target={word.text} />
          </p>
          {example.translation && (
            <details>
              <summary>
                Xem bản dịch <ChevronDown size={14} aria-hidden="true" />
              </summary>
              <p className="muted">{example.translation}</p>
            </details>
          )}
        </div>
      )}
      <div className="daily-word-actions">
        <button
          className="button secondary"
          aria-pressed={saved}
          disabled={busy}
          onClick={() =>
            void change((snapshot) => setWordSaved(snapshot, word.id, !(snapshot.savedWords ?? []).includes(word.id)))
          }
        >
          {saved ? "Bỏ lưu" : "Lưu"}
        </button>
        <button className="button secondary" disabled={busy} onClick={() => onPractice(word)}>
          Luyện
        </button>
      </div>
    </section>
  );
}
