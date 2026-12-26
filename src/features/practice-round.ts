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
  roundTitle,
  wordLevels,
  type PracticeFormat,
} from "../data/practice";
import { PRACTICE_ROUTE } from "../domain/practice-repeat";
import type { Word } from "../domain/types";
import { useEnglishVoices } from "../lib/use-english-voices";
import { useApp } from "../state/provider";
import { wordOverview } from "./word-overview";

export type Scope = "all" | "learned" | "missed" | "due" | "saved" | "lesson" | "topic" | "chosen";
interface Choice {
  scope: Scope;
  lessonId?: number;
  topicId?: string;
  count: number;
  /** Kinds to ask; none means the usual mix. */
  formats: readonly PracticeFormat[];
  /** Words picked one by one, for the "chosen" group. */
  wordIds: readonly string[];
}
// Coming back for another round in the same tab keeps what was chosen; nothing here is saved.
/** Few words split into parts or have a verb form, so chosen kinds look through more of the group. */
const SPARE_TIMES = 12;
let lastChoice: Choice = { scope: "learned", count: 10, formats: [], wordIds: [] };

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

  const { groups, currentLesson } = useMemo(() => {
    const { stats } = wordOverview(catalog.words, data, clock);
    const levels = wordLevels(data);
    const saved = new Set(data.savedWords ?? []);
    const pick = (test: (word: Word) => boolean) => catalog.words.filter(test);
    return {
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
    { id: "learned", title: "Từ đã học", words: groups.learned },
    { id: "missed", title: "Chưa thuộc", words: groups.missed },
    { id: "due", title: "Đến hạn ôn", words: groups.due },
    { id: "saved", title: "Từ đã lưu", words: groups.saved },
    { id: "lesson", title: "Theo bài", words: catalog.words.filter(({ lesson }) => lesson === lessonId) },
    { id: "topic", title: "Theo chủ đề", words: catalog.words.filter(({ lesson }) => topicLessons.has(lesson)) },
    { id: "all", title: "Cả quyển", words: catalog.words },
    { id: "chosen", title: "Tự chọn từ", words: catalog.words.filter(({ id }) => choice.wordIds.includes(id)) },
  ];
  // Picking words one by one starts from none, so that group stays open while it is still empty.
  const scope =
    scopes.find(({ id, words }) => id === choice.scope && (words.length || id === "chosen")) ??
    scopes.find(({ id }) => id === "all")!;
  const usable = (format: PracticeFormat) =>
    (canListen || !isListeningFormat(format)) && hasPractice(format, scope.words, book);
  const change = (next: Partial<Choice>) => {
    lastChoice = { ...choice, ...next };
    setChoice(lastChoice);
    setError("");
  };

  /** Opens a round with what is chosen now; the button on the missed words asks them in the usual mix. */
  const begin = async (from: Scope = scope.id) => {
    if (running.current) return;
    const source = scopes.find(({ id, words }) => id === from && words.length) ?? scope;
    const formats = from === scope.id ? choice.formats.filter(usable) : [];
    const single = formats.length === 1;
    running.current = true;
    setLoading(true);
    setError("");
    try {
      const words = pickWords(source.words, data, choice.count, crypto.randomUUID(), clock);
      // Some words have no question of a chosen kind; more of them keep the round full.
      const spare = formats.length
        ? pickWords(source.words, data, choice.count * SPARE_TIMES, crypto.randomUUID(), clock)
        : [];
      const packs = await Promise.all(
        packLessons(formats, [...words, ...spare], crypto.randomUUID()).map((lesson) =>
          loadClozeLesson(book, lesson).catch((reason: unknown) => {
            // A mix can do without one lesson's written questions; a single format cannot.
            if (!single) return [];
            throw reason;
          }),
        ),
      );
      const started = await startExercises(
        (seed, snapshot) => {
          const questions = makePractice({
            formats,
            words,
            spare,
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
        formats.length ? `Luyện tập · ${roundTitle(formats)}` : "Luyện tập",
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
    missed: groups.missed,
    count: choice.count,
    formats: choice.formats.filter(usable),
    wordIds: choice.wordIds,
    usable,
    change,
    begin,
    canListen,
    loading,
    error,
  };
}
