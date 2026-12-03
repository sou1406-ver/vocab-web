"use client";
import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { activeBook, bookById, books } from "../data/catalog";
import { useApp } from "../state/provider";
import { Icon, ProgressBar, Empty } from "../shared/ui";
import { makeRecognitionQuestions } from "../domain/learning";
import { useWord } from "../app/context";
import { useStatusBadge } from "../shared/use-word-status";
import { exerciseEntry, loadClozeLesson, makeWordFormQuestions, makeCatalogClozeQuestions } from "../data/cloze";
import { makeBuildQuestions } from "../data/build";
import { makeSynonymQuestions } from "../data/synonyms";
import { makeMatchQuestions } from "../data/match";
import { makeListeningQuestions } from "../data/listening";
import { useEnglishVoices } from "../lib/use-english-voices";
import { needsLearning } from "../domain/lexicon";
import { contextQuestions, passageFor } from "../data/passages";
import { lessonOverview } from "../domain/lesson-overview";
import { WordDots, WordPreview } from "../components/WordDots";

export default function Lessons({ bookId, lessonId: id }: { bookId?: string; lessonId?: string }) {
  const { data, start, startExercises, busy, change, clock } = useApp();
  const statusBadge = useStatusBadge();
  // Lesson pages name their book in the URL; the list follows the learner's active book.
  const book = bookById(bookId) ?? activeBook(data.settings);
  const catalog = book.catalog;
  const lessonStats = useMemo(
    () =>
      id
        ? []
        : lessonOverview(
            catalog,
            { progress: data.progress, events: data.events, settings: data.settings },
            clock || Date.now(),
          ),
    [id, catalog, catalog.version, data.progress, data.events, data.settings, clock],
  );
  const voices = useEnglishVoices();
  const [listeningError, setListeningError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingKind, setLoadingKind] = useState<"cloze-choice" | "word-form-choice" | "word-form" | null>(null);
  const [loadError, setLoadError] = useState("");
  const [recognitionError, setRecognitionError] = useState("");
  const [buildError, setBuildError] = useState("");
  const [synonymError, setSynonymError] = useState("");
  const [matchError, setMatchError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [id],
  );
  const inspect = useWord();
  const router = useRouter();
  const lesson = catalog.lessons.find((l) => l.id === Number(id));
  const active = data.session && data.session.phase !== "complete";
  if (id && !lesson)
    return (
      <div className="page">
        <Empty as="h1" title="Không tìm thấy bài này">
          <Link className="button primary" href="/lessons">
            Về danh sách bài
          </Link>
        </Empty>
      </div>
    );
  if (lesson) {
    const exercise = exerciseEntry(book, lesson.id);
    const practiceCloze = async (kind: "cloze-choice" | "word-form-choice" | "word-form") => {
      if (active) return router.push("/study");
      const controller = new AbortController();
      request.current?.abort();
      request.current = controller;
      setLoading(true);
      setLoadingKind(kind);
      setLoadError("");
      try {
        const sourceKind = kind === "word-form" ? "word-form-choice" : kind;
        const questions = (await loadClozeLesson(book, lesson.id, controller.signal)).filter(
          (q) => q.kind === sourceKind,
        );
        if (
          !controller.signal.aborted &&
          (await startExercises(
            (sessionId, snapshot) =>
              kind === "word-form"
                ? makeWordFormQuestions(questions, catalog.words)
                : kind === "cloze-choice"
                  ? makeCatalogClozeQuestions(questions, catalog, sessionId, snapshot.progress)
                  : questions,
            `${kind === "cloze-choice" ? "Điền chỗ trống" : kind === "word-form" ? "Dạng từ · Gõ" : "Dạng từ"} · ${lesson.title}`,
          ))
        )
          router.push("/study");
      } catch {
        if (!controller.signal.aborted) setLoadError("Không tải được bài tập. Hãy thử lại.");
      } finally {
        if (request.current === controller) setLoading(false);
      }
    };
    const words = catalog.words.filter((w) => w.lesson === lesson.id);
    const listeningGroups = [
      { kind: "listen-choice", title: "Nghe chọn từ" },
      { kind: "listen-type", title: "Nghe gõ từ" },
    ] as const;
    const practiceListening = async (kind: "listen-choice" | "listen-type") => {
      if (active) return router.push("/study");
      setListeningError("");
      try {
        if (
          await startExercises(
            (id, snapshot) => makeListeningQuestions(words, catalog, kind, id, snapshot.progress),
            `${kind === "listen-choice" ? "Nghe chọn từ" : "Nghe gõ từ"} · ${lesson.translation}`,
          )
        )
          router.push("/study");
      } catch (error) {
        setListeningError(error instanceof Error ? error.message : "Chưa mở được bài nghe.");
      }
    };
    const buildCount = makeBuildQuestions(words, "preview").length;
    const synonymGroups = [
      { kind: "synonym-choice", title: "Đồng nghĩa", description: "Chọn từ đồng nghĩa; câu trái nghĩa có nhãn riêng." },
      {
        kind: "synonym-context",
        title: "Gần nghĩa trong câu",
        description: "Chọn từ gần nghĩa nhất với từ được gạch chân.",
      },
    ] as const;
    const practiceSynonym = async (kind: (typeof synonymGroups)[number]["kind"]) => {
      if (active) return router.push("/study");
      setSynonymError("");
      try {
        if (
          await startExercises(
            (sessionId, snapshot) => makeSynonymQuestions(words, catalog.words, kind, sessionId, snapshot.progress),
            `${kind === "synonym-choice" ? "Đồng nghĩa / trái nghĩa" : "Gần nghĩa trong câu"} · ${lesson.title}`,
          )
        )
          router.push("/study");
      } catch (error) {
        setSynonymError(error instanceof Error ? error.message : "Chưa mở được bài đồng nghĩa.");
      }
    };
    const practiceBuild = async () => {
      if (active) return router.push("/study");
      setBuildError("");
      try {
        if (await startExercises((sessionId) => makeBuildQuestions(words, sessionId), `Ghép từ · ${lesson.title}`))
          router.push("/study");
      } catch (error) {
        setBuildError(error instanceof Error ? error.message : "Chưa mở được bài ghép từ.");
      }
    };
    const untested = words.filter((w) => needsLearning(w, data));
    const passage = passageFor(book, lesson.id);
    const learned = words.length - untested.length;
    const practiceRecognition = async () => {
      if (active) return router.push("/study");
      setRecognitionError("");
      try {
        const title = `Chọn nghĩa / chọn từ · ${lesson.title}`;
        const offset =
          (data.history.filter((item) => item.mode === "practice" && item.title === title).length * 6) % words.length;
        const batch = [...words.slice(offset), ...words.slice(0, offset)].slice(0, 6);
        if (
          await startExercises(
            (sessionId, snapshot) => makeRecognitionQuestions(batch, catalog.words, sessionId, snapshot.progress),
            title,
          )
        )
          router.push("/study");
      } catch (error) {
        setRecognitionError(error instanceof Error ? error.message : "Chưa mở được bài luyện.");
      }
    };
    const begin = async () => {
      if (active) return router.push("/study");
      if (
        await start(
          (untested.length ? untested : words).slice(0, 5),
          untested.length ? "learn" : "practice",
          `Bài ${lesson.id} · ${lesson.title}`,
        )
      )
        router.push("/study");
    };
    return (
      <div className="page">
        <Link className="back-link" href="/lessons">
          ← Tất cả bài học
        </Link>
        <div className="page-heading">
          <div>
            <p className="eyebrow">
              BÀI {String(lesson.id).padStart(2, "0")} · {catalog.topics.find((t) => t.id === lesson.topicId)?.title}
            </p>
            <h1 tabIndex={-1}>{lesson.title}</h1>
            <p className="page-subtitle">
              {lesson.translation} · {words.length} từ vựng trong ngữ cảnh
            </p>
          </div>
          <button className="button primary" onClick={() => void begin()} disabled={busy}>
            {active ? "Tiếp tục lượt đang học" : untested.length ? "Học 5 từ tiếp theo" : "Luyện lại bài"}
            <Icon name="arrow" />
          </button>
        </div>
        {passage && (
          <section className="panel cloze-practice" aria-label="Ngữ cảnh">
            <div>
              <h2>Ngữ cảnh</h2>
              <p>Đọc, nghe, dùng cụm từ và tự viết câu. Luyện thêm không đổi lịch ôn.</p>
            </div>
            <button
              className="button secondary"
              disabled={busy || Boolean(active)}
              onClick={() =>
                void startExercises(contextQuestions(passage, book), `Ngữ cảnh · ${lesson.title}`).then((saved) => {
                  if (saved) router.push("/study");
                })
              }
            >
              Luyện trong ngữ cảnh
            </button>
          </section>
        )}
        <div className="lesson-overview panel">
          <div>
            <b>
              {learned}
              <span>/{words.length}</span>
            </b>
            <p>từ đã học và kiểm tra</p>
          </div>
          <div className="lesson-overview-progress">
            <ProgressBar value={(learned / words.length) * 100} label="Tiến độ bài" />
            <p>Học để hiểu trước, quay lại ôn để nhớ lâu.</p>
          </div>
          <div>
            <b>{words.filter((w) => (data.progress[w.id]?.box ?? 0) >= 5).length}</b>
            <p>từ nhớ ổn định</p>
          </div>
        </div>
        {(
          [
            { kind: "cloze-choice", title: "Điền chỗ trống", button: "Luyện điền chỗ trống" },
            { kind: "word-form-choice", title: "Dạng từ", button: "Luyện dạng từ" },
            { kind: "word-form", title: "Dạng từ — gõ", button: "Luyện dạng từ — gõ" },
          ] as const
        ).map((group) => (
          <section className="panel cloze-practice" aria-label={group.title} key={group.kind}>
            <div>
              <h2>{group.title}</h2>
              <p>
                {group.kind === "word-form" ? "Tối đa " : ""}
                {exercise?.kinds[group.kind === "word-form" ? "word-form-choice" : group.kind] ?? 0} câu ·{" "}
                {group.kind === "word-form"
                  ? "Gõ đúng dạng từ trong câu, có từ gợi ý trong ngoặc."
                  : group.kind === "word-form-choice"
                    ? "Chọn đúng dạng từ trong câu."
                    : "Chọn từ phù hợp trong câu."}{" "}
                Luyện thêm không tăng bậc ôn.
              </p>
              {loadError && loadingKind === group.kind && <p role="alert">{loadError}</p>}
              {active && <p>Tiếp tục hoặc kết thúc lượt đang học trước khi mở bài luyện mới.</p>}
            </div>
            <button
              className="button secondary"
              disabled={
                busy ||
                loading ||
                Boolean(active) ||
                !exercise?.kinds[group.kind === "word-form" ? "word-form-choice" : group.kind]
              }
              onClick={() => void practiceCloze(group.kind)}
            >
              {loading && loadingKind === group.kind ? "Đang tải bài tập…" : group.button}
              <Icon name="arrow" />
            </button>
          </section>
        ))}
        {buildCount > 0 && (
          <section className="panel cloze-practice" aria-label="Ghép từ">
            <div>
              <h2>Ghép từ</h2>
              {buildError && <p role="alert">{buildError}</p>}
              <p>{buildCount} câu · Ghép gốc và phụ tố theo nghĩa. Luyện thêm không tăng bậc ôn.</p>
            </div>
            <button
              className="button secondary"
              disabled={busy || loading || Boolean(active)}
              onClick={() => void practiceBuild()}
            >
              Ghép từ <Icon name="arrow" />
            </button>
          </section>
        )}
        {synonymGroups.map((group) => {
          const count = makeSynonymQuestions(words, catalog.words, group.kind, "preview", data.progress).length;
          return (
            count > 0 && (
              <section className="panel cloze-practice" aria-label={group.title} key={group.kind}>
                <div>
                  <h2>{group.title}</h2>
                  <p>
                    {count} câu · {group.description} Luyện thêm không tăng bậc ôn.
                  </p>
                  {synonymError && <p role="alert">{synonymError}</p>}
                </div>
                <button
                  className="button secondary"
                  disabled={busy || loading || Boolean(active)}
                  onClick={() => void practiceSynonym(group.kind)}
                >
                  {group.title}
                  <Icon name="arrow" />
                </button>
              </section>
            )
          );
        })}
        {voices.length > 0 &&
          listeningGroups.map((group) => (
            <section className="panel cloze-practice" aria-label={group.title} key={group.kind}>
              <div>
                <h2>{group.title}</h2>
                <p>
                  {words.length} câu · Nghe phát âm rồi {group.kind === "listen-choice" ? "chọn" : "gõ"} từ. Luyện thêm
                  không tăng bậc ôn.
                </p>
                {listeningError && <p role="alert">{listeningError}</p>}
              </div>
              <button
                className="button secondary"
                disabled={busy || loading || Boolean(active)}
                onClick={() => void practiceListening(group.kind)}
              >
                {group.title}
                <Icon name="arrow" />
              </button>
            </section>
          ))}
        <section className="panel cloze-practice" aria-label="Chọn nghĩa và chọn từ">
          <div>
            <h2>Chọn nghĩa / chọn từ</h2>
            {recognitionError && <p role="alert">{recognitionError}</p>}
            <p>
              {Math.min(words.length, 6) * 2} câu · Nhìn từ chọn nghĩa, nhìn nghĩa chọn từ. Luyện thêm không tăng bậc
              ôn.
            </p>
          </div>
          <button
            className="button secondary"
            disabled={busy || loading || Boolean(active)}
            onClick={() => void practiceRecognition()}
          >
            Luyện chọn nghĩa / chọn từ <Icon name="arrow" />
          </button>
        </section>
        <div className="section-heading">
          <h2>Từ vựng trong bài</h2>
          <span className="muted">Bấm vào từ để xem nghĩa và ví dụ</span>
        </div>
        <div className="word-list">
          {words.map((word, index) => (
            <button className="word-row" key={word.id} onClick={() => inspect(word)}>
              <span className="word-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="word-row-main">
                <b lang="en">{word.text}</b>
                <span>{word.meaning}</span>
              </span>
              <span className="pos" data-pos={word.pos}>
                {word.pos}
              </span>
              {statusBadge(word.id)}
              <Icon name="chevron" size={16} />
            </button>
          ))}
        </div>
        <p className="quiet-note">
          Kiểm tra trong lượt học giúp lên lịch ôn. Bài kiểm tra qua bài sẽ được bổ sung ở giai đoạn sau.
        </p>
      </div>
    );
  }
  // The lesson to continue: the first one already started but unfinished, else the first not yet started.
  const nextLessonId = (
    lessonStats.find((item) => item.learned > 0 && item.learned < item.total) ??
    lessonStats.find((item) => item.learned < item.total)
  )?.lesson.id;
  // Lessons grouped under their topic, so the topic name is a heading instead of a label repeated on every card.
  const lessonGroups = catalog.topics
    .map((item) => {
      const lessons = lessonStats.filter((stat) => stat.lesson.topicId === item.id);
      return {
        topic: item,
        lessons,
        learned: lessons.reduce((sum, stat) => sum + stat.learned, 0),
        total: lessons.reduce((sum, stat) => sum + stat.total, 0),
      };
    })
    .filter((group) => group.lessons.length > 0);
  const practiceMatch = async (topicId: string) => {
    if (active) return router.push("/study");
    setMatchError("");
    try {
      if (
        await startExercises(
          (id) => makeMatchQuestions(catalog, topicId, data.progress, id),
          `Nối từ · ${catalog.topics.find((item) => item.id === topicId)?.title ?? topicId}`,
        )
      )
        router.push("/study");
    } catch (error) {
      setMatchError(error instanceof Error ? error.message : "Chưa mở được bảng nối từ.");
    }
  };
  const learnedTotal = lessonStats.reduce((sum, stat) => sum + stat.learned, 0);
  const next = lessonStats.find((item) => item.lesson.id === nextLessonId);
  return (
    <div className="page lessons-list-page">
      <div className="lessons-heading">
        <h1 tabIndex={-1}>Bài học</h1>
        <span className="muted">
          {learnedTotal}/{catalog.words.length} từ
        </span>
      </div>
      {books.length > 1 && (
        <label className="book-picker">
          Bộ sách{" "}
          <select
            value={book.id}
            disabled={busy}
            onChange={(event) =>
              void change((current) => ({ ...current, settings: { ...current.settings, bookId: event.target.value } }))
            }
          >
            {books.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {next && (
        <div className="lessons-continue">
          <div className="lessons-continue-content">
            <h2>
              Tiếp tục: {String(next.lesson.id).padStart(2, "0")} · <span lang="en">{next.lesson.title}</span>
            </h2>
            <div className="lessons-continue-progress">
              <WordDots dots={next.dots} learned={next.learned} due={next.due} />
              <span className="muted">
                {next.learned}/{next.total} từ
              </span>
            </div>
            <WordPreview words={next.words} mobileWords={4} />
          </div>
          <Link className="button primary" href={active ? "/study" : `/books/${book.id}/lessons/${next.lesson.id}`}>
            Học tiếp
          </Link>
        </div>
      )}
      {lessonGroups.map((group) => (
        <section className="lesson-topic" aria-labelledby={`topic-${group.topic.id}`} key={group.topic.id}>
          <div className="lesson-list-heading">
            <h2 id={`topic-${group.topic.id}`}>{group.topic.title}</h2>
            <span
              className="topic-segments"
              role="img"
              aria-label={group.lessons
                .map((item) => `Bài ${item.lesson.id}: ${item.learned}/${item.total} từ`)
                .join(", ")}
            >
              {group.lessons.map((item) => (
                <span
                  className="topic-segment"
                  key={item.lesson.id}
                  data-state={item.learned === item.total ? "complete" : item.learned ? "started" : "new"}
                >
                  <span style={{ width: `${item.total ? (item.learned / item.total) * 100 : 0}%` }} />
                </span>
              ))}
            </span>
            <span className="muted">
              {group.learned}/{group.total}
            </span>
          </div>
          <ul className="lesson-rows">
            {group.lessons.map(({ lesson: l, learned, total, due, dots, words }) => (
              <li key={l.id}>
                <Link
                  className="lesson-row"
                  data-current={l.id === nextLessonId || undefined}
                  href={`/books/${book.id}/lessons/${l.id}`}
                >
                  <span className="lesson-index">{String(l.id).padStart(2, "0")}</span>
                  <span className="lesson-copy">
                    <span className="lesson-names">
                      <span className="lesson-title" lang="en">
                        {l.title}
                      </span>
                      <span className="lesson-translation">{l.translation}</span>
                    </span>
                    <WordPreview words={words} />
                  </span>
                  <span className="lesson-row-progress">
                    <WordDots dots={dots} learned={learned} due={due} />
                    <span>
                      {learned}/{total}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="topic-match-section" aria-label="Nối từ theo chủ đề">
        <h2>Luyện nối từ</h2>
        <ul className="topic-match-rows">
          {catalog.topics.map((item) => (
            <li key={item.id}>
              <span>{item.title}</span>
              <button
                className="button secondary"
                disabled={busy}
                aria-label={`Nối từ: ${item.title}`}
                onClick={() => void practiceMatch(item.id)}
              >
                Nối từ <Icon name="arrow" size={16} />
              </button>
            </li>
          ))}
        </ul>
        {matchError && (
          <p className="inline-error" role="alert">
            {matchError}
          </p>
        )}
      </section>
    </div>
  );
}
