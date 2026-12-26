"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWord } from "../app/context";
import { SceneArt } from "../components/SceneArt";
import { practiceGroups, practiceTitles, type PracticeChoice } from "../data/practice";
import { Icon, type IconName } from "../shared/ui";
import { useApp } from "../state/provider";
import { usePracticeRound } from "./practice-round";
import "./practice.css";

const counts = [10, 20, 30];
const formatIcons: Record<Exclude<PracticeChoice, "mix">, IconName> = {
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
const memory = [
  ["known", "Thuộc"],
  ["met", "Đang nhớ"],
  ["missed", "Chưa thuộc"],
  ["new", "Chưa gặp"],
] as const;
const MISSED_SHOWN = 8;

export function Practice() {
  const { data, busy, ready } = useApp();
  const router = useRouter();
  const inspect = useWord();
  const round = usePracticeRound();
  const { catalog, scopes, scope, lessonId, topicId, levels, missed, usable, change, begin, loading } = round;
  const active = data.session && data.session.phase !== "complete";
  const disabled = !ready || busy || loading;
  const tally = new Map<string, number>();
  for (const { id } of scope.words) {
    const level = levels.get(id) ?? "new";
    tally.set(level, (tally.get(level) ?? 0) + 1);
  }

  return (
    <div className="page practice-page">
      <section className="practice-hero">
        <div className="practice-intro">
          <h1 tabIndex={-1}>Luyện tập</h1>
          <p>Mỗi câu một dạng khác nhau. Đúng thì qua luôn, sai thì xem lại từ rồi làm lại.</p>
        </div>
        <SceneArt scene="study" />
        <fieldset className="practice-source" disabled={Boolean(active)}>
          <legend>Lấy từ ở đâu</legend>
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
        </fieldset>
        <div className="practice-memory">
          <div className="practice-memory-bar" aria-hidden="true">
            {memory.map(([id]) => (
              <i key={id} data-level={id} style={{ flexGrow: tally.get(id) ?? 0 }} />
            ))}
          </div>
          <ul aria-label="Trí nhớ của bạn với nhóm từ này">
            {memory.map(([id, title]) => (
              <li key={id} data-level={id}>
                <b>{tally.get(id) ?? 0}</b> {title}
              </li>
            ))}
          </ul>
        </div>
        <div className="practice-start">
          <button
            className="button primary"
            disabled={disabled}
            onClick={() => (active ? router.push("/study") : void begin("mix"))}
          >
            {active ? "Tiếp tục lượt đang học" : loading ? "Đang mở…" : "Bắt đầu"} <Icon name="arrow" size={20} />
          </button>
          {!active && (
            <div className="segmented" role="group" aria-label="Số câu">
              {counts.map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={round.count === count}
                  onClick={() => change({ count })}
                >
                  {count} câu
                </button>
              ))}
            </div>
          )}
        </div>
        {round.error && <p role="alert">{round.error}</p>}
      </section>

      {missed.length > 0 && (
        <section className="practice-missed" aria-labelledby="missed-title">
          <div className="practice-title">
            <h2 id="missed-title">Từ chưa thuộc</h2>
            {!active && (
              <button className="button secondary" disabled={disabled} onClick={() => void begin("mix", "missed")}>
                Luyện {missed.length} từ này
              </button>
            )}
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

      {!active && (
        <section aria-labelledby="kinds-title">
          <div className="practice-title">
            <h2 id="kinds-title">Hoặc chỉ một dạng</h2>
          </div>
          <div className="practice-groups">
            {practiceGroups.map(({ title, formats }) => (
              <div className="practice-group" key={title} role="group" aria-label={title}>
                <h3>{title}</h3>
                <div className="practice-tiles">
                  {formats.map(([id]) => (
                    <button key={id} disabled={disabled || !usable(id)} onClick={() => void begin(id)}>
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
        </section>
      )}
    </div>
  );
}
