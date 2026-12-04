"use client";
import { WrittenSentences } from "../components/WrittenSentences";
import { scoredAnswer } from "../domain/context";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "../state/provider";
import { activeBook } from "../data/catalog";
import { dayKey, statusOf } from "../domain/learning";
import { Chip, Icon, IconTile, ProgressBar } from "../shared/ui";
import { useWord } from "../app/context";
import { exerciseProgress } from "../domain/exercise-progress";
import { CultivationCard } from "../components/CultivationCard";
import { replaySkills, skillGaps, skillLabels, summariseSkills } from "../domain/skills";
import { Illustration } from "../components/Illustration";
import { ActivityCalendar, VocabularyMap } from "./ProgressMaps";
import { progressTotals, hasStableSkills } from "./learning-highlights";

export default function Progress({ emptyArt }: { emptyArt?: string }) {
  const { data, start, busy, clock } = useApp();
  const router = useRouter();
  const inspect = useWord();
  const book = activeBook(data.settings);
  const { catalog } = book;
  const all = [...catalog.words, ...data.customWords];
  const exerciseGroups = exerciseProgress(data.events, new Set(all.map((word) => word.id)));
  const replayed = replaySkills(data.events, data.settings.timezone);
  const { learned, stable } = progressTotals(catalog.words, data.progress, replayed);
  const attemptedGroups = exerciseGroups.filter((group) => group.accuracy !== null);
  const unattemptedGroups = exerciseGroups.filter((group) => group.total === 0);
  const scored = data.events.filter(scoredAnswer);
  const correct = scored.filter((e) => e.correct).length;
  const skills = summariseSkills(
    replayed,
    catalog.words.map((word) => word.id),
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
    <div className="page progress-page ui-styled-page">
      <header className="page-heading">
        <div>
          <h1 tabIndex={-1}>Tiến độ</h1>
          <p className="progress-total muted">
            <span>
              <strong className="ui-display">{learned}</strong> đã học
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              <strong>{stable}</strong> nhớ ổn định
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {scored.length ? (
                <>
                  <strong>{Math.round((correct / scored.length) * 100)}%</strong> đúng
                </>
              ) : (
                "Chưa có câu trả lời"
              )}
            </span>
          </p>
        </div>
      </header>
      <CultivationCard />
      <ActivityCalendar events={data.events} today={dayKey(clock, data.settings.timezone)} />
      <VocabularyMap book={book} data={data} clock={clock} />
      {!data.events.length ? (
        <section className="panel empty-state" aria-labelledby="progress-empty-title">
          {emptyArt ? (
            <Illustration src={emptyArt} size={88} alt="Minh họa trước lượt học đầu tiên" />
          ) : (
            <IconTile tone="accent">
              <Icon name="chart" size={18} />
            </IconTile>
          )}
          <h2 id="progress-empty-title">Chưa có lượt học nào</h2>
          <p className="muted">Làm một lượt ngắn để thấy kết quả và nhịp học của bạn ở đây.</p>
          <Link href="/" className="button primary">
            Bắt đầu học
          </Link>
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="section-heading">
              <h2>Những từ cần thêm thời gian</h2>
              <Link className="text-link" href="/library?filter=weak">
                Xem tất cả <Icon name="arrow" size={16} />
              </Link>
            </div>
            {weak.length ? (
              <div className="compact-word-list">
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
                    <Icon name="chevron" size={16} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted">Chưa có từ cần luyện lại.</p>
            )}
          </section>
          {(skills.recognition.tested > 0 || skills.recall.tested > 0) && (
            <section className="panel skills-panel" aria-labelledby="skills-title">
              <div className="section-heading">
                <h2 id="skills-title">Hai kỹ năng</h2>
                <span className="muted">Lịch ôn riêng</span>
              </div>
              <div className="skills-grid">
                {(["recognition", "recall"] as const).map((skill) => (
                  <div className={`skill-card skill-card--${skill}`} key={skill}>
                    <h3>{skillLabels[skill]}</h3>
                    <p className="muted">{skill === "recognition" ? "Chọn đúng đáp án" : "Tự gõ ra đáp án"}</p>
                    <ProgressBar
                      value={(skills[skill].tested / catalog.words.length) * 100}
                      label={`${skillLabels[skill]}: ${skills[skill].tested} trên ${catalog.words.length} từ đã kiểm tra`}
                    />
                    <dl>
                      <div>
                        <dt>Đã kiểm tra</dt>
                        <dd>{skills[skill].tested}</dd>
                      </div>
                      <div>
                        <dt>Nhớ ổn định</dt>
                        <dd>{skills[skill].stable}</dd>
                      </div>
                      <div>
                        <dt>Đến hạn</dt>
                        <dd>{skills[skill].due}</dd>
                      </div>
                    </dl>
                  </div>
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
                            Nhận biết bậc {gap.recognition} · Tự nhớ bậc {gap.recall}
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
              <p className="quiet-note">
                Mỗi kỹ năng có lịch ôn riêng; mỗi ngày một từ chỉ ôn một kỹ năng. Từ “nhớ ổn định” khi cả hai kỹ năng
                đạt bậc 5.
              </p>
            </section>
          )}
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
        </>
      )}
      <WrittenSentences />
    </div>
  );
}
