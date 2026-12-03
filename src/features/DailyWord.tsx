import { useEffect, useState } from "react";
import { Speak } from "../shared/ui";
import type { Word } from "../domain/types";
import { pickDailyWord } from "./learning-highlights";

export function DailyWord({
  day,
  storageKey,
  words,
  dueIds,
}: {
  day: string;
  storageKey: string;
  words: Word[];
  dueIds: readonly string[];
}) {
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
  return (
    <section className="panel daily-word" aria-labelledby="daily-word-heading">
      <h2 id="daily-word-heading">Từ của hôm nay</h2>
      <div className="daily-word-line">
        <strong className="daily-word-term" lang="en">
          {word.text}
        </strong>
        <Speak text={word.text} />
      </div>
      <p className="daily-word-details muted">
        <span>{word.ipa}</span>
        <span>{word.pos}</span>
      </p>
      <p>{word.meaning}</p>
      {example && (
        <div className="daily-word-example">
          <p lang="en">{example.text}</p>
          <p className="muted">{example.translation}</p>
        </div>
      )}
    </section>
  );
}
