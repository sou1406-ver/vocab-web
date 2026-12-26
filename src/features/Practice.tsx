"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { SceneArt } from "../components/SceneArt";
import { activeBook } from "../data/catalog";
import { loadClozeLesson } from "../data/cloze";
import {
  hasPractice,
  isListeningFormat,
  makePractice,
  packLessons,
  practiceGroups,
  practiceTitles,
  type PracticeChoice,
} from "../data/practice";
import type { Word } from "../domain/types";
import { useEnglishVoices } from "../lib/use-english-voices";
import { Icon, type IconName } from "../shared/ui";
import { useApp } from "../state/provider";
import { wordOverview } from "./word-overview";
import "./practice.css";

type Scope = "learned" | "weak" | "due" | "saved" | "lesson" | "topic";
interface Choice {
  scope?: Scope;
  lessonId?: number;
  topicId?: string;
  format: PracticeChoice;
  count: number;
}
const counts = [10, 20, 30];
const formatIcons: Record<PracticeChoice, IconName> = {
  mix: "target",
  recognition: "circle-check",
  typing: "keyboard",
  match: "match",
  synonyms: "swap",
  "cloze-choice": "blank",
  "verb-form": "review",
  "word-form": "shapes",
  build: "puzzle",
  arrange: "order",
  writing: "write",
  "listen-choice": "audio",
  "listen-meaning": "bulb",
  "listen-cloze": "headphones",
  "listen-type": "keyboard",
};
// Coming back for another round in the same tab keeps what was chosen; nothing here is saved.
let lastChoice: Choice = { format: "mix", count: 10 };

export function Practice() {
  const { data, clock, busy, ready, startExercises } = useApp();
  const router = useRouter();
  const voices = useEnglishVoices();
  const canListen = voices.length > 0;
  const [choice, setChoice] = useState(lastChoice);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const running = useRef(false);
  const book = activeBook(data.settings);
  const { catalog } = book;
  const active = data.session && data.session.phase !== "complete";

  const { groups, currentLesson } = useMemo(() => {
    const { stats } = wordOverview(catalog.words, data, clock);
    const saved = new Set(data.savedWords ?? []);
    const pick = (test: (word: Word) => boolean) => catalog.words.filter(test);
    return {
      groups: {
        learned: pick(({ id }) => stats.get(id)!.learned),
        weak: pick(({ id }) => stats.get(id)!.incorrect > 0),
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
  const scopes: { id: Scope; title: string; words: Word[] }[] = [
    { id: "learned", title: "Từ đã học", words: groups.learned },
    { id: "weak", title: "Từ hay sai", words: groups.weak },
    { id: "due", title: "Từ đến hạn ôn", words: groups.due },
    { id: "saved", title: "Từ đã lưu", words: groups.saved },
    { id: "lesson", title: "Theo bài", words: catalog.words.filter(({ lesson }) => lesson === lessonId) },
    {
      id: "topic",
      title: "Theo chủ đề",
      words: catalog.words.filter(({ lesson }) => catalog.lessons.find(({ id }) => id === lesson)?.topicId === topicId),
    },
  ];
  const wanted = scopes.find(({ id }) => id === choice.scope);
  const scope = wanted?.words.length ? wanted : groups.learned.length >= 6 ? scopes[0] : scopes[4];
  const usable = (format: PracticeChoice) =>
    (canListen || !isListeningFormat(format)) && hasPractice(format, scope.words, book);
  const format = usable(choice.format) ? choice.format : "mix";
  const change = (next: Partial<Choice>) => {
    lastChoice = { ...choice, ...next };
    setChoice(lastChoice);
    setError("");
  };

  const begin = async () => {
    if (active) return router.push("/study");
    if (running.current) return;
    running.current = true;
    setLoading(true);
    setError("");
    try {
      const packs = await Promise.all(
        packLessons(format, scope.words, crypto.randomUUID()).map((lesson) =>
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
            words: scope.words,
            book,
            packs: packs.flat(),
            count: choice.count,
            seed,
            progress: snapshot.progress,
            canListen,
          });
          if (!questions.length) throw new Error("Nhóm từ này chưa có câu cho dạng đã chọn. Hãy đổi nhóm từ.");
          return questions;
        },
        `Luyện tập · ${practiceTitles.get(format)}`,
        "/practice",
      );
      if (started) router.push("/study");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chưa mở được bài luyện. Hãy thử lại.");
    } finally {
      running.current = false;
      setLoading(false);
    }
  };

  const formatOption = (id: PracticeChoice) => (
    <label className="practice-option practice-tile" key={id}>
      <input
        type="radio"
        name="format"
        checked={format === id}
        disabled={!usable(id)}
        onChange={() => change({ format: id })}
      />
      <span>
        <Icon name={formatIcons[id]} size={24} />
        {practiceTitles.get(id)}
        {id === "mix" && <small>Chủ yếu tự gõ, chia từ và xếp câu</small>}
      </span>
    </label>
  );

  return (
    <div className="page practice-page">
      <header className="practice-heading">
        <div>
          <h1 tabIndex={-1}>Luyện tập</h1>
          <p className="muted">Chọn từ và dạng bài rồi làm luôn. Lịch ôn của bạn không đổi.</p>
        </div>
        <SceneArt scene="study" />
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void begin();
        }}
      >
        <fieldset className="practice-field">
          <legend>Luyện từ nào</legend>
          <div className="practice-options">
            {scopes
              .filter(({ words }) => words.length)
              .map(({ id, title, words }) => (
                <label className="practice-option" key={id}>
                  <input type="radio" name="scope" checked={scope.id === id} onChange={() => change({ scope: id })} />
                  <span>
                    {title} <small>{words.length} từ</small>
                  </span>
                </label>
              ))}
          </div>
          {scope.id === "lesson" && (
            <select
              className="practice-select"
              aria-label="Chọn bài"
              value={lessonId}
              onChange={(event) => change({ scope: "lesson", lessonId: Number(event.target.value) })}
            >
              {catalog.lessons.map(({ id, title, translation }) => (
                <option key={id} value={id}>
                  Bài {id} · {title} ({translation})
                </option>
              ))}
            </select>
          )}
          {scope.id === "topic" && (
            <select
              className="practice-select"
              aria-label="Chọn chủ đề"
              value={topicId}
              onChange={(event) => change({ scope: "topic", topicId: event.target.value })}
            >
              {catalog.topics.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          )}
        </fieldset>
        <fieldset className="practice-field">
          <legend>Dạng bài</legend>
          <div className="practice-mix">{formatOption("mix")}</div>
          <div className="practice-groups">
            {practiceGroups.map(({ title, formats }) => (
              <div className="practice-group" key={title} role="group" aria-label={title}>
                <p className="practice-group-title">{title}</p>
                <div className="practice-tiles">{formats.map(([id]) => formatOption(id))}</div>
              </div>
            ))}
          </div>
          {!canListen && (
            <p className="muted">
              Bài nghe cần giọng đọc tiếng Anh trên máy.{" "}
              <Link className="text-link" href="/settings">
                Cài đặt phát âm
              </Link>
            </p>
          )}
        </fieldset>
        <div className="practice-start">
          <div className="practice-count">
            <span id="practice-count">Số câu</span>
            <div className="segmented" role="group" aria-labelledby="practice-count">
              {counts.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={choice.count === count}
                  onClick={() => change({ count })}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
          <button className="button primary" type="submit" disabled={!ready || busy || loading}>
            {active ? "Tiếp tục lượt đang học" : loading ? "Đang mở…" : "Bắt đầu"} <Icon name="arrow" size={18} />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </div>
  );
}
