"use client";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { activeBook } from "../data/catalog";
import { loadClozeLesson } from "../data/cloze";
import {
  hasPractice,
  isListeningFormat,
  makePractice,
  packLessons,
  pickWords,
  practiceTitles,
  wordLevels,
  type PracticeChoice,
} from "../data/practice";
import { PRACTICE_ROUTE } from "../domain/practice-repeat";
import type { Word } from "../domain/types";
import { useEnglishVoices } from "../lib/use-english-voices";
import { useApp } from "../state/provider";
import { wordOverview } from "./word-overview";

export type Scope = "all" | "learned" | "missed" | "due" | "saved" | "lesson" | "topic";
interface Choice {
  scope: Scope;
  lessonId?: number;
  topicId?: string;
  count: number;
}
// Coming back for another round in the same tab keeps what was chosen; nothing here is saved.
let lastChoice: Choice = { scope: "all", count: 10 };
let lastFormat: PracticeChoice = "mix";

/** The words and kind chosen for practice, and the way to open a round; the result page uses it to go on. */
export function usePracticeRound() {
  const { data, clock, startExercises } = useApp();
  const router = useRouter();
  const canListen = useEnglishVoices().length > 0;
  const [choice, setChoice] = useState(lastChoice);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const running = useRef(false);
  const book = activeBook(data.settings);
  const { catalog } = book;

  const { levels, groups, currentLesson } = useMemo(() => {
    const { stats } = wordOverview(catalog.words, data, clock);
    const levels = wordLevels(data);
    const saved = new Set(data.savedWords ?? []);
    const pick = (test: (word: Word) => boolean) => catalog.words.filter(test);
    return {
      levels,
      groups: {
        learned: pick(({ id }) => stats.get(id)!.learned),
        missed: pick(({ id }) => levels.get(id) === "missed"),
        due: pick(({ id }) => Boolean(stats.get(id)!.due)),
        saved: pick(({ id }) => saved.has(id)),
      },
      currentLesson: catalog.words.find(({ id }) => !stats.get(id)!.learned)?.lesson ?? catalog.lessons[0].id,
    };
  }, [catalog, clock, data]);

  const lessonId = catalog.lessons.some(({ id }) => id === choice.lessonId) ? choice.lessonId! : currentLesson;
  const topicId =
    catalog.topics.find(({ id }) => id === choice.topicId)?.id ??
    catalog.lessons.find(({ id }) => id === lessonId)!.topicId;
  const topicLessons = new Set(catalog.lessons.filter((lesson) => lesson.topicId === topicId).map(({ id }) => id));
  const scopes: { id: Scope; title: string; words: readonly Word[] }[] = [
    { id: "all", title: "Ngẫu nhiên cả quyển", words: catalog.words },
    { id: "learned", title: "Từ đã học", words: groups.learned },
    { id: "missed", title: "Từ chưa thuộc", words: groups.missed },
    { id: "due", title: "Từ đến hạn ôn", words: groups.due },
    { id: "saved", title: "Từ đã lưu", words: groups.saved },
    { id: "lesson", title: "Theo bài", words: catalog.words.filter(({ lesson }) => lesson === lessonId) },
    { id: "topic", title: "Theo chủ đề", words: catalog.words.filter(({ lesson }) => topicLessons.has(lesson)) },
  ];
  const scope = scopes.find(({ id, words }) => id === choice.scope && words.length) ?? scopes[0];
  const usable = (format: PracticeChoice) =>
    (canListen || !isListeningFormat(format)) && hasPractice(format, scope.words, book);
  const change = (next: Partial<Choice>) => {
    lastChoice = { ...choice, ...next };
    setChoice(lastChoice);
    setError("");
  };

  /** Opens a round of one kind, or of the kind played last when going on from a finished round. */
  const begin = async (wanted: PracticeChoice = lastFormat, from: Scope = scope.id) => {
    if (running.current) return;
    const source = scopes.find(({ id, words }) => id === from && words.length) ?? scopes[0];
    const format = usable(wanted) ? wanted : "mix";
    lastFormat = format;
    running.current = true;
    setLoading(true);
    setError("");
    try {
      // One kind may suit only some words, so only the mix settles on its words before loading their exercises.
      const words = format === "mix" ? pickWords(source.words, data, choice.count, crypto.randomUUID()) : source.words;
      const packs = await Promise.all(
        packLessons(format, words, crypto.randomUUID()).map((lesson) =>
          loadClozeLesson(book, lesson).catch((reason: unknown) => {
            // A mix can do without one lesson's written questions; a single format cannot.
            if (format === "mix") return [];
            throw reason;
          }),
        ),
      );
      const started = await startExercises(
        (seed, snapshot) => {
          const questions = makePractice({
            format,
            words,
            book,
            packs: packs.flat(),
            count: choice.count,
            seed,
            progress: snapshot.progress,
            levels: wordLevels(snapshot),
            canListen,
          });
          if (!questions.length) throw new Error("Nhóm từ này chưa có câu cho dạng đã chọn. Hãy đổi nhóm từ.");
          return questions;
        },
        `Luyện tập · ${practiceTitles.get(format)}`,
        PRACTICE_ROUTE,
      );
      if (started) router.push("/study");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chưa mở được bài luyện. Hãy thử lại.");
    } finally {
      running.current = false;
      setLoading(false);
    }
  };
  return {
    catalog,
    scopes,
    scope,
    lessonId,
    topicId,
    levels,
    missed: groups.missed,
    count: choice.count,
    usable,
    change,
    begin,
    canListen,
    loading,
    error,
  };
}
