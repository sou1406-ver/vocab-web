"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { activeBook } from "../data/catalog";
import { dayKey, TIMEZONE } from "../domain/learning";
import type { Word } from "../domain/types";
import { useApp } from "../state/provider";
import { DailyWord } from "./DailyWord";
import { wordOverview } from "./word-overview";

export function DailyWordToday() {
  const { data, start, profileKey, clock } = useApp();
  const router = useRouter();
  const book = activeBook(data.settings);
  const { words, overview } = useMemo(() => {
    const words = [...book.catalog.words, ...data.customWords];
    return { words, overview: wordOverview(words, data, clock) };
  }, [book, data, clock]);
  const day = dayKey(clock, TIMEZONE);
  const storageKey = `vocab:daily-word:${profileKey}:${book.id}`;
  const practise = async (word: Word) => {
    if (data.session && data.session.phase !== "complete") return router.push("/study");
    if (await start([word], "practice", `Luyện từ · ${word.text}`)) router.push("/study");
  };
  return (
    <DailyWord
      key={`${storageKey}:${day}`}
      day={day}
      storageKey={storageKey}
      words={words}
      dueIds={overview.reviews.due.map(({ wordId }) => overview.canonicalId(wordId))}
      onPractice={(word) => void practise(word)}
    />
  );
}
