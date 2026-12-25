"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { activeBook, type Book } from "../../data/catalog";
import { dailyLessons } from "../../data/daily";
import { answerDaily, DAILY_SIZE, dailyAnswers, type DailyKind } from "../../domain/daily";
import { dayKey } from "../../domain/learning";
import type { ClozeChoiceQuestion, ListeningQuestion, Snapshot } from "../../domain/types";
import { useApp } from "../../state/provider";

interface DailySet<Item, Answer> {
  day: string;
  items: Item[];
  answers: Answer[];
}
export type PickDaily<Item> = (
  book: Book,
  snapshot: Snapshot,
  lessons: number[],
  seed: string,
) => Item[] | Promise<Item[]>;

/**
 * One set per day, profile and book. The set and what was typed stay on this device, so words studied later in the day
 * do not swap the questions; the answers themselves go to the answer log.
 */
export function useDailySet<Item, Answer>(kind: DailyKind, pick: PickDaily<Item>) {
  const { data, clock, profileKey, change, busy, error } = useApp();
  const book = activeBook(data.settings);
  const [day] = useState(() => dayKey(clock, data.settings.timezone));
  const key = `vocab:daily:${kind}:${profileKey}:${book.id}`;
  const [set, setSet] = useState<DailySet<Item, Answer>>();
  const start = useRef({ book, data, pick });

  useEffect(() => {
    let gone = false;
    const open = async (): Promise<DailySet<Item, Answer>> => {
      try {
        const saved = JSON.parse(localStorage.getItem(key) ?? "null") as DailySet<Item, Answer> | null;
        if (saved?.day === day && saved.items?.length === DAILY_SIZE && Array.isArray(saved.answers)) return saved;
      } catch {
        // Storage is off or the saved set is damaged: draw today's set again.
      }
      const { book, data, pick } = start.current;
      const seed = `${key}:${day}`;
      return { day, items: await pick(book, data, dailyLessons(book, data, seed), seed), answers: [] };
    };
    void open().then((next) => {
      if (!gone) setSet(next);
    });
    return () => {
      gone = true;
    };
  }, [day, key]);

  const save = useCallback(
    async (question: ClozeChoiceQuestion | ListeningQuestion, input: string, answer: Answer) => {
      if (!set) return false;
      const index = set.answers.length;
      if (!(await change((snapshot) => answerDaily(snapshot, book.catalog, kind, day, index, question, input))))
        return false;
      const next = { ...set, answers: [...set.answers, answer] };
      setSet(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // The set stays in memory until the page is closed.
      }
      return true;
    },
    [book, change, day, key, kind, set],
  );

  const logged = dailyAnswers(data.events, day, kind);
  return { set, save, busy, error, book, logged };
}
