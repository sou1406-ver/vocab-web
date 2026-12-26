"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useWord } from "../app/context";
import { SceneArt } from "../components/SceneArt";
import { practiceGroups, practiceTitles, type PracticeFormat } from "../data/practice";
import { openPractice } from "../domain/open-session";
import type { Word } from "../domain/types";
import { Icon, type IconName } from "../shared/ui";
import { useApp } from "../state/provider";
import { useOpenLesson } from "../state/use-open-lesson";
import { usePracticeRound } from "./practice-round";
import "./practice.css";

const counts = [5, 10, 20, 30, 50];
const formatIcons: Record<PracticeFormat, IconName> = {
  "part-5": "write",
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
const MISSED_SHOWN = 8;

/** Words ticked one by one, a lesson at a time or found by typing. */
function WordPicker({
  words,
  lessonId,
  chosen,
  onChange,
}: {
  words: readonly Word[];
  lessonId: number;
  chosen: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const id = useId();
  const text = query.trim().toLowerCase();
  const shown = text
    ? words.filter((word) => word.text.toLowerCase().includes(text) || word.meaning.toLowerCase().includes(text))
    : words.filter(({ lesson }) => lesson === lessonId);
  const ticked = new Set(chosen);
  const allTicked = shown.length > 0 && shown.every((word) => ticked.has(word.id));
  const toggle = (ids: readonly string[], on: boolean) =>
    onChange(on ? [...new Set([...chosen, ...ids])] : chosen.filter((item) => !ids.includes(item)));
  return (
    <div className="practice-picker">
      <label className="sr-only" htmlFor={id}>
        Tìm từ để chọn
      </label>
      <input
        id={id}
        type="search"
        className="practice-select"
        placeholder="Tìm từ trong cả quyển"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="practice-words" role="group" aria-label="Các từ để chọn">
        {shown.slice(0, 24).map((word) => (
          <label key={word.id} className="practice-word">
            <input
              type="checkbox"
              checked={ticked.has(word.id)}
              onChange={(event) => toggle([word.id], event.target.checked)}
            />
            <span>
              <b lang="en">{word.text}</b> <small>{word.meaning}</small>
            </span>
          </label>
        ))}
        {!shown.length && <p>Không có từ nào khớp.</p>}
      </div>
      <p>
        <strong>Đã chọn {chosen.length} từ</strong>
        {!text && (
          <button
            type="button"
            className="text-link"
            onClick={() =>
              toggle(
                shown.map((word) => word.id),
                !allTicked,
              )
            }
          >
            {allTicked ? "Bỏ cả bài này" : "Chọn cả bài này"}
          </button>
        )}
        {chosen.length > 0 && (
          <button type="button" className="text-link" onClick={() => onChange([])}>
            Bỏ hết
          </button>
        )}
      </p>
    </div>
  );
}

export function Practice() {
  const { data, busy, ready } = useApp();
  const router = useRouter();
  const inspect = useWord();
  const round = usePracticeRound();
  const { catalog, scopes, scope, lessonId, topicId, missed, usable, change, begin, loading } = round;
  const { lesson, goOn } = useOpenLesson();
  const unfinished = openPractice(data);
  const disabled = !ready || busy || loading || !scope.words.length;
  const start = loading ? "Đang mở…" : "Bắt đầu";
  // A match board is a round of its own, so it replaces the other kinds instead of joining them.
  const toggleFormat = (id: PracticeFormat) =>
    change({
      formats: round.formats.includes(id)
        ? round.formats.filter((item) => item !== id)
        : id === "match"
          ? [id]
          : [...round.formats.filter((item) => item !== "match"), id],
    });

  return (
    <div className="page practice-page">
      <section className="practice-hero">
        <div className="practice-intro">
          <h1 tabIndex={-1}>Luyện tập</h1>
          <p>Mỗi câu một dạng khác nhau. Đúng thì qua luôn, sai thì xem lại từ rồi làm lại.</p>
          {lesson && (
            <p className="practice-kept">
              Bài đang học vẫn được giữ.{" "}
              <button type="button" className="text-link" disabled={busy} onClick={() => void goOn()}>
                Quay lại {lesson.title}
              </button>
            </p>
          )}
        </div>
        <SceneArt scene="study" />
        <fieldset className="practice-source">
          <legend>Lấy từ ở đâu</legend>
          <div className="practice-options">
            {scopes
              .filter(({ id, words }) => words.length || id === "chosen")
              .map(({ id, title, words }) => (
                <label className="practice-option" key={id}>
                  <input type="radio" name="scope" checked={scope.id === id} onChange={() => change({ scope: id })} />
                  <span>
                    {title} {words.length > 0 && <small>{words.length} từ</small>}
                  </span>
                </label>
              ))}
          </div>
          {(scope.id === "lesson" || scope.id === "chosen") && (
            <select
              className="practice-select"
              aria-label="Chọn bài"
              value={lessonId}
              onChange={(event) => change({ lessonId: Number(event.target.value) })}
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
              onChange={(event) => change({ topicId: event.target.value })}
            >
              {catalog.topics.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          )}
          {scope.id === "chosen" && (
            <WordPicker
              words={catalog.words}
              lessonId={lessonId}
              chosen={round.wordIds}
              onChange={(wordIds) => change({ wordIds })}
            />
          )}
        </fieldset>
        <div className="practice-start">
          <button className="button primary" disabled={disabled} onClick={() => void begin()}>
            {start} <Icon name="arrow" size={20} />
          </button>
          <div className="segmented" role="group" aria-label="Số câu">
            {counts.map((count) => (
              <button key={count} type="button" aria-pressed={round.count === count} onClick={() => change({ count })}>
                {count} câu
              </button>
            ))}
          </div>
          {round.formats.length > 0 && <p>Dạng bài: {round.formats.map((id) => practiceTitles.get(id)).join(", ")}</p>}
          {unfinished && (
            <button type="button" className="text-link" onClick={() => router.push("/study")}>
              Làm tiếp lượt dở ({unfinished.index + 1}/{unfinished.questions.length})
            </button>
          )}
        </div>
        {round.error && <p role="alert">{round.error}</p>}
      </section>

      {missed.length > 0 && (
        <section className="practice-missed" aria-labelledby="missed-title">
          <div className="practice-title">
            <h2 id="missed-title">Từ chưa thuộc</h2>
            <button
              className="button secondary"
              disabled={!ready || busy || loading}
              onClick={() => void begin("missed")}
            >
              Luyện {missed.length} từ này
            </button>
          </div>
          <ul>
            {missed.slice(0, MISSED_SHOWN).map((word) => (
              <li key={word.id}>
                <button onClick={() => inspect(word)}>
                  <b lang="en">{word.text}</b>
                  <span>{word.meaning}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="kinds-title">
        <div className="practice-title">
          <h2 id="kinds-title">Chọn dạng bài</h2>
          {round.formats.length > 0 && (
            <button type="button" className="text-link" onClick={() => change({ formats: [] })}>
              Bỏ chọn
            </button>
          )}
        </div>
        <div className="practice-groups">
          {practiceGroups.map(({ title, formats }) => (
            <div className="practice-group" key={title} role="group" aria-label={title}>
              <h3>{title}</h3>
              <div className="practice-tiles">
                {formats.map(([id]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={round.formats.includes(id)}
                    disabled={!usable(id)}
                    onClick={() => toggleFormat(id)}
                  >
                    <Icon name={formatIcons[id]} size={24} />
                    {practiceTitles.get(id)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {!round.canListen && (
          <p className="muted">
            Bài nghe cần giọng đọc tiếng Anh trên máy.{" "}
            <Link className="text-link" href="/settings">
              Cài đặt phát âm
            </Link>
          </p>
        )}
        {round.formats.length > 0 && (
          <button className="button primary practice-go" disabled={disabled} onClick={() => void begin()}>
            {start} với {round.formats.length} dạng <Icon name="arrow" size={20} />
          </button>
        )}
      </section>
    </div>
  );
}
