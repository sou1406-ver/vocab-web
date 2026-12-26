"use client";
import { WrittenSentences } from "../components/WrittenSentences";
import { scoredAnswer } from "../domain/context";
import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "../state/provider";
import { activeBook } from "../data/catalog";
import { dayKey, statusOf } from "../domain/learning";
import { learningItems } from "../domain/lexicon";
import { Chip, Icon, ProgressBar } from "../shared/ui";
import { useWord } from "../app/context";
import { exerciseProgress } from "../domain/exercise-progress";
import { CultivationCard } from "../components/CultivationCard";
import { skillGaps } from "../domain/skills";
import { SceneArt } from "../components/SceneArt";
import { ActivityCalendar, ReviewForecast, VocabularyMap } from "./ProgressMaps";
import { progressTotals, hasStableSkills, recentSkillBreakdown, sevenDayForecast } from "./learning-highlights";
import { wordOverview } from "./word-overview";

export default function Progress() {
  const { data, start, busy, clock } = useApp();
  const router = useRouter();
  const inspect = useWord();
  const book = activeBook(data.settings);
  const { catalog } = book;
  const { all, overview } = useMemo(() => {
    const all = [...catalog.words, ...data.customWords];
    return { all, overview: wordOverview(all, data, clock) };
  }, [catalog, data, clock]);
  const exerciseGroups = exerciseProgress(data.events, new Set(all.map((word) => word.id)));
  const replayed = overview.skills;
  const { learned, stable } = progressTotals(catalog.words, data.progress, replayed);
  const total = catalog.words.length;
  const wordStages = [
    { id: "stable", count: stable, label: "nhớ ổn định" },
    { id: "learning", count: learned - stable, label: "đang ôn" },
    { id: "new", count: total - learned, label: "chưa học" },
  ];
  const attemptedGroups = exerciseGroups.filter((group) => group.accuracy !== null);
  const unattemptedGroups = exerciseGroups.filter((group) => group.total === 0);
  const scored = data.events.filter(scoredAnswer);
  const correct = scored.filter((e) => e.correct).length;
  const forecast = sevenDayForecast(all, overview.nextReview, clock, data.settings.timezone);
  const skills = recentSkillBreakdown(
    replayed,
    new Set(catalog.words.flatMap(learningItems).map((item) => item.id)),
    data.events,
    clock,
    data.settings.timezone,
  );
  const wordById = new Map(catalog.words.map((word) => [word.id, word]));
  const gaps = skillGaps(
    replayed,
    catalog.words.map((word) => word.id),
  ).slice(0, 5);
  // Practice only: it never changes a skill's box or due date, so extra drills cannot distort the schedule.
  const practiseGaps = async () => {
    if (data.session && data.session.phase !== "complete") return router.push("/study");
    const words = gaps.flatMap((gap) => wordById.get(gap.wordId) ?? []);
    if (words.length && (await start(words, "practice", "Luyện kỹ năng còn yếu"))) router.push("/study");
  };
  const weak = all
    .filter((w) => (data.progress[w.id]?.incorrect ?? 0) > 0)
    .sort((a, b) => data.progress[b.id].incorrect - data.progress[a.id].incorrect)
    .slice(0, 5);
  return (
    <div className="page one-screen progress-page ui-styled-page">
      <header className="page-heading">
        <h1 tabIndex={-1}>Tiến độ</h1>
      </header>
      <div className="progress-hero">
        <section className="progress-words" aria-labelledby="progress-words-title">
          <h2 id="progress-words-title">Vốn từ của bạn</h2>
          <p className="progress-words-count">
            <strong>{learned}</strong>
            <span>/{total} từ đã học</span>
          </p>
          <div className="progress-words-bar" aria-hidden="true">
            {wordStages.map(
              (stage) =>
                stage.count > 0 && <span key={stage.id} data-stage={stage.id} style={{ flexGrow: stage.count }} />,
            )}
          </div>
          <ul className="progress-words-key" aria-label="Vốn từ theo mức nhớ">
            {wordStages.map((stage) => (
              <li key={stage.id}>
                <i data-stage={stage.id} aria-hidden="true" />
                <strong>{stage.count}</strong> {stage.label}
              </li>
            ))}
          </ul>
        </section>
        <CultivationCard variant="progress" />
        <section className="progress-accuracy" aria-labelledby="progress-accuracy-title">
          <h2 id="progress-accuracy-title">Trả lời đúng</h2>
          <p className="progress-tile-value">
            {scored.length ? `${Math.round((correct / scored.length) * 100)}%` : "0%"}
          </p>
          <p>{scored.length ? `${correct} trên ${scored.length} câu` : "Chưa có câu trả lời"}</p>
        </section>
        <ReviewForecast forecast={forecast} />
      </div>
      <div className="progress-rhythm">
        <ActivityCalendar events={data.events} today={dayKey(clock, data.settings.timezone)} />
        {weak.length > 0 && (
          <section className="progress-weak">
            <div className="section-heading">
              <h2>Những từ cần thêm thời gian</h2>
              <Link className="text-link" href="/library?filter=weak">
                Xem tất cả <Icon name="arrow" size={16} />
              </Link>
            </div>
            <div className="progress-weak-list">
              {weak.map((word) => (
                <button key={word.id} onClick={() => inspect(word)}>
                  <span>
                    <b lang="en">{word.text}</b>
                    <small>{word.meaning}</small>
                  </span>
                  <Chip tone="danger">
                    {statusOf(data.progress[word.id], hasStableSkills(word, data.progress, replayed))} · Sai{" "}
                    {data.progress[word.id].incorrect} lần
                  </Chip>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      {!data.events.length ? (
        <section className="panel empty-state" aria-labelledby="progress-empty-title">
          <SceneArt scene="empty" />
          <h2 id="progress-empty-title">Chưa có lượt học nào</h2>
          <p className="muted">Làm một lượt ngắn để thấy kết quả và nhịp học của bạn ở đây.</p>
          <Link href="/" className="button primary">
            Bắt đầu học
          </Link>
        </section>
      ) : (
        <details className="progress-details">
          <summary>
            Xem chi tiết: kỹ năng, bản đồ từ, từng nhóm bài tập <Icon name="chevron-down" size={18} />
          </summary>
          <section className="panel skills-panel" aria-labelledby="skills-title">
            <h2 id="skills-title" className="ui-section-title">
              Kỹ năng
            </h2>
            <div className="progress-skill-rows">
              {(["recognition", "recall"] as const).map((skill) => {
                const name = skill === "recognition" ? "Nhận ra" : "Tự nhớ";
                const { boxes, total, correct } = skills[skill];
                const distribution = boxes.map((count, index) => `Bậc ${index + 1}: ${count}`);
                return (
                  <div className="progress-skill-row" key={skill}>
                    <h3>{name}</h3>
                    <div className="progress-skill-bar" role="img" aria-label={`${name} · ${distribution.join(", ")}`}>
                      {boxes.map(
                        (count, index) =>
                          count > 0 && (
                            <span
                              key={index}
                              data-box={index + 1}
                              title={distribution[index]}
                              style={{ flexGrow: count }}
                            />
                          ),
                      )}
                    </div>
                    <p className="muted">
                      {total
                        ? `${Math.round((100 * correct) / total)}% đúng trong 30 ngày`
                        : "Chưa có câu trả lời trong 30 ngày"}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="progress-skill-legend" aria-label="Chú giải bậc ôn">
              <span>Bậc</span>
              {skills.recognition.boxes.map((_, index) => (
                <span key={index}>
                  <i aria-hidden="true" data-box={index + 1} />
                  {index + 1}
                </span>
              ))}
            </div>
            {gaps.length > 0 && (
              <div className="skill-gaps">
                <div className="section-heading">
                  <h3>Lệch kỹ năng</h3>
                  <button className="button secondary" disabled={busy} onClick={() => void practiseGaps()}>
                    Luyện thêm {gaps.length} từ
                  </button>
                </div>
                <div className="compact-word-list">
                  {gaps.map((gap) => {
                    const word = wordById.get(gap.wordId);
                    if (!word) return null;
                    return (
                      <button key={gap.wordId} onClick={() => inspect(word)}>
                        <span>
                          <b lang="en">{word.text}</b>
                          <small>{word.meaning}</small>
                        </span>
                        <span className="status-badge">
                          Nhận ra bậc {gap.recognition} · Tự nhớ bậc {gap.recall}
                        </span>
                        <Icon name="chevron" size={16} />
                      </button>
                    );
                  })}
                </div>
                <p className="quiet-note">
                  Kỹ năng yếu hơn kém kỹ năng kia từ 2 bậc trở lên. Luyện thêm không đổi lịch ôn.
                </p>
              </div>
            )}
          </section>
          <VocabularyMap book={book} data={data} clock={clock} />
          <section className="exercise-results" aria-labelledby="exercise-results-title">
            <div className="section-heading">
              <h2 id="exercise-results-title">Theo nhóm bài tập</h2>
              <span className="muted">Độ chính xác · {book.shortTitle}</span>
            </div>
            <div className="exercise-results-grid">
              {attemptedGroups.map((group) => (
                <article
                  className={`exercise-result-card exercise-result-card--${group.id}`}
                  key={group.id}
                  aria-labelledby={`exercise-${group.id}`}
                >
                  <div className="exercise-result-heading">
                    <div>
                      <h3 id={`exercise-${group.id}`}>{group.title}</h3>
                      <p className="muted">{group.description}</p>
                    </div>
                    <strong className="exercise-result-value">{group.accuracy}%</strong>
                  </div>
                  <ProgressBar value={group.accuracy ?? 0} label={`${group.title}: ${group.accuracy}% đúng`} />
                  <p className="muted">
                    {group.correct}/{group.total} câu tự trả lời đúng
                  </p>
                </article>
              ))}
            </div>
            {unattemptedGroups.length > 0 && (
              <p className="exercise-unattempted muted">
                Chưa làm: {unattemptedGroups.map((group) => group.title).join(", ")}
              </p>
            )}
            {attemptedGroups.length > 0 && (
              <p className="quiet-note">Tính theo câu đã trả lời có ghi dạng bài, gồm cả luyện thêm.</p>
            )}
          </section>
          {data.history.length > 0 && (
            <section className="panel history-panel">
              <div className="section-heading">
                <h2>Các lượt gần đây</h2>
                <Icon name="clock" />
              </div>
              {data.history
                .slice(-5)
                .reverse()
                .map((h) => (
                  <div className="history-row" key={h.id}>
                    <span>
                      <b>{h.title}</b>
                      <small>
                        {new Intl.DateTimeFormat("vi", {
                          day: "numeric",
                          month: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: data.settings.timezone,
                        }).format(h.at)}{" "}
                        · {h.finished ? "Hoàn thành" : "Kết thúc sớm"}
                      </small>
                    </span>
                    <span>
                      {h.correct}/{h.total} đúng
                    </span>
                  </div>
                ))}
            </section>
          )}
          <WrittenSentences />
        </details>
      )}
    </div>
  );
}
