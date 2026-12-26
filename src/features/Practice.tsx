"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SceneArt } from "../components/SceneArt";
import { practiceGroups, practiceTitles, type PracticeChoice } from "../data/practice";
import { Icon, type IconName } from "../shared/ui";
import { useApp } from "../state/provider";
import { usePracticeRound } from "./practice-round";
import "./practice.css";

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
export function Practice() {
  const { data, busy, ready } = useApp();
  const router = useRouter();
  const round = usePracticeRound();
  const { catalog, scopes, scope, lessonId, topicId, format, usable, change, canListen, loading, error } = round;
  const active = data.session && data.session.phase !== "complete";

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
        {id === "mix" && (
          <small>Nghe, điền câu, gõ từ, chia từ, xếp câu. Sai mới hiện lại từ; lượt sau ưu tiên từ chưa thuộc.</small>
        )}
      </span>
    </label>
  );

  return (
    <div className="page practice-page">
      <header className="practice-heading">
        <div>
          <h1 tabIndex={-1}>Luyện tập</h1>
          <p className="muted">Bấm Bắt đầu là làm luôn, chưa học từ cũng được. Lịch ôn của bạn không đổi.</p>
        </div>
        <SceneArt scene="study" />
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (active) router.push("/study");
          else void round.begin();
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
          <details className="practice-single" open={format !== "mix" || undefined}>
            <summary>Chỉ luyện một dạng</summary>
            <div className="practice-groups">
              {practiceGroups.map(({ title, formats }) => (
                <div className="practice-group" key={title} role="group" aria-label={title}>
                  <p className="practice-group-title">{title}</p>
                  <div className="practice-tiles">{formats.map(([id]) => formatOption(id))}</div>
                </div>
              ))}
            </div>
          </details>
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
                  aria-pressed={round.count === count}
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
