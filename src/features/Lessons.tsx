"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { activeBook, bookById } from "../data/catalog";
import { useApp } from "../state/provider";
import { Icon, ProgressBar, Empty } from "../shared/ui";
import { makeRecognitionQuestions } from "../domain/learning";
import { useWord } from "../app/context";
import { useStatusBadge } from "../shared/use-word-status";
import { exerciseEntry, loadClozeLesson, makeWordFormQuestions, makeCatalogClozeQuestions } from "../data/cloze";
import { makeBuildQuestions } from "../data/build";
import { makeSynonymQuestions } from "../data/synonyms";
import { makeListeningQuestions } from "../data/listening";
import { useEnglishVoices } from "../lib/use-english-voices";
import { needsLearning } from "../domain/lexicon";
import { clipFor } from "../data/clips";
import { contextQuestions, passageFor, writingQuestions } from "../data/passages";
import { shuffleSeeded } from "../domain/random";

interface LessonPractice {
  title: string;
  detail: string;
  button: string;
  action: () => void;
  unavailable?: boolean;
  pending?: boolean;
}

export default function Lessons({ bookId, lessonId: id }: { bookId?: string; lessonId?: string }) {
  const { data, start, startGroupedLearn, startExercises, busy, ready, error } = useApp();
  const statusBadge = useStatusBadge();
  // Lesson pages name their book in the URL; the list follows the learner's active book.
  const book = bookById(bookId) ?? activeBook(data.settings);
  const catalog = book.catalog;
  const voices = useEnglishVoices();
  const [listeningError, setListeningError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingKind, setLoadingKind] = useState<"cloze-choice" | "word-form-choice" | "word-form" | null>(null);
  const [loadError, setLoadError] = useState("");
  const [recognitionError, setRecognitionError] = useState("");
  const [buildError, setBuildError] = useState("");
  const [synonymError, setSynonymError] = useState("");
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
      { kind: "synonym-choice", title: "Đồng nghĩa" },
      { kind: "synonym-context", title: "Gần nghĩa trong câu" },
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
    const untested = words.filter((word) => needsLearning(word, data));
    const batch = (untested.length ? untested : words).slice(0, 5);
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
      const title = `Bài ${lesson.id} · ${lesson.title}`;
      // Lessons with film moments open with guessing from the film, then the memorising steps.
      const started =
        untested.length && words.some((word) => clipFor(word))
          ? await startGroupedLearn(batch, title, `/books/${book.id}/lessons/${lesson.id}`)
          : await start(batch, untested.length ? "learn" : "practice", title);
      if (started) router.push("/study");
    };
    const practiceWriting = async () => {
      const title = `Đặt câu · ${lesson.title}`;
      const offset = (data.history.filter((item) => item.title === title).length * 5) % words.length;
      const next = [...words.slice(offset), ...words.slice(0, offset)].slice(0, 5);
      if (await startExercises(writingQuestions(book, next), title, `/books/${book.id}/lessons/${lesson.id}`))
        router.push("/study");
    };
    const clozeGroups = [
      { kind: "cloze-choice", title: "Điền chỗ trống", button: "Luyện điền chỗ trống" },
      { kind: "word-form-choice", title: "Dạng từ", button: "Luyện dạng từ" },
      { kind: "word-form", title: "Dạng từ — gõ", button: "Luyện dạng từ — gõ" },
    ] as const;
    const practices: LessonPractice[] = [
      {
        title: "Đặt câu",
        detail: "Tự viết 5 câu, so với câu mẫu",
        button: "Luyện đặt câu",
        action: () => void practiceWriting(),
      },
      ...clozeGroups.map((group) => {
        const count = exercise?.kinds[group.kind === "word-form" ? "word-form-choice" : group.kind] ?? 0;
        return {
          title: group.title,
          detail: `${group.kind === "word-form" ? "Tối đa " : ""}${count} câu`,
          button: group.button,
          action: () => void practiceCloze(group.kind),
          unavailable: count === 0,
          pending: loading && loadingKind === group.kind,
        };
      }),
      ...(buildCount
        ? [
            {
              title: "Ghép từ",
              detail: `${buildCount} câu`,
              button: "Ghép từ",
              action: () => void practiceBuild(),
            },
          ]
        : []),
      ...synonymGroups.flatMap((group) => {
        const count = makeSynonymQuestions(words, catalog.words, group.kind, "preview", data.progress).length;
        return count
          ? [
              {
                title: group.title,
                detail: `${count} câu`,
                button: group.title,
                action: () => void practiceSynonym(group.kind),
              },
            ]
          : [];
      }),
      ...(voices.length > 0
        ? listeningGroups.map((group) => ({
            title: group.title,
            detail: `${words.length} câu`,
            button: group.title,
            action: () => void practiceListening(group.kind),
          }))
        : []),
    ];
    if (passage) {
      practices.unshift({
        title: "Ngữ cảnh",
        detail: "Đọc, nghe và tự viết câu",
        button: "Luyện trong ngữ cảnh",
        action: () => {
          void startExercises(contextQuestions(passage, book), `Ngữ cảnh · ${lesson.title}`).then((saved) => {
            if (saved) router.push("/study");
          });
        },
      });
    }
    practices.push({
      title: "Chọn nghĩa / chọn từ",
      detail: `${Math.min(words.length, 6) * 2} câu`,
      button: "Luyện chọn nghĩa / chọn từ",
      action: () => void practiceRecognition(),
    });
    const errors = [
      ...new Set([loadError, buildError, synonymError, listeningError, recognitionError].filter(Boolean)),
    ];
    return (
      <div className="page lesson-detail-page">
        <Link className="back-link" href="/lessons">
          ← Tất cả bài học
        </Link>
        <div className="page-heading">
          <div>
            <p className="lesson-detail-topic muted">
              Bài {String(lesson.id).padStart(2, "0")} · {catalog.topics.find((t) => t.id === lesson.topicId)?.title}
            </p>
            <h1 tabIndex={-1}>{lesson.title}</h1>
            <p className="page-subtitle">
              {lesson.translation} · {words.length} từ vựng trong ngữ cảnh
            </p>
          </div>
          <button className="button primary" onClick={() => void begin()} disabled={!ready || busy}>
            {active ? "Tiếp tục lượt đang học" : untested.length ? `Học ${batch.length} từ tiếp theo` : "Luyện lại bài"}
            <Icon name="arrow" />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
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
          </div>
          <div>
            <b>{words.filter((w) => (data.progress[w.id]?.box ?? 0) >= 5).length}</b>
            <p>từ nhớ ổn định</p>
          </div>
        </div>
        <div className="lesson-detail-columns">
          <section className="lesson-words" aria-labelledby="lesson-words-title">
            <div className="section-heading">
              <h2 id="lesson-words-title">Từ vựng trong bài</h2>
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
          </section>
          <section className="panel lesson-practice" aria-labelledby="lesson-practice-title">
            <h2 id="lesson-practice-title">Luyện thêm</h2>
            <p className="muted">Luyện thêm không tăng bậc ôn.</p>
            {active && (
              <p className="lesson-practice-note muted">
                Tiếp tục hoặc kết thúc lượt đang học trước khi mở bài luyện mới.
              </p>
            )}
            <div className="lesson-practice-rows">
              {book.id === "toeic-600" && lesson.id % 5 === 0 && (
                <section className="lesson-practice-row" aria-label="Word Review">
                  <div>
                    <h3 lang="en">Word Review</h3>
                    <span className="muted">Từ vựng của 5 bài gần nhất</span>
                  </div>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={!ready || busy || Boolean(active)}
                    onClick={async () => {
                      const group = catalog.words.filter(
                        (word) => word.lesson >= lesson.id - 4 && word.lesson <= lesson.id,
                      );
                      if (
                        await start(
                          shuffleSeeded(group, crypto.randomUUID()),
                          "practice",
                          "Word Review",
                          `/books/${book.id}/lessons/${lesson.id}`,
                        )
                      )
                        router.push("/study");
                    }}
                  >
                    Ôn nhóm bài
                  </button>
                </section>
              )}
              {practices.map((practice) => (
                <section className="lesson-practice-row" aria-label={practice.title} key={practice.title}>
                  <div>
                    <h3>{practice.title}</h3>
                    <span className="muted">{practice.detail}</span>
                  </div>
                  <button
                    className="button secondary"
                    aria-label={practice.pending ? "Đang tải bài tập…" : practice.button}
                    disabled={busy || loading || Boolean(active) || practice.unavailable}
                    onClick={practice.action}
                  >
                    {practice.pending ? "Đang tải" : practice.button.startsWith("Luyện") ? "Luyện" : practice.button}
                  </button>
                </section>
              ))}
            </div>
            {errors.length > 0 && (
              <div className="lesson-practice-note" role="alert">
                {errors.map((error) => (
                  <p key={error}>{error}</p>
                ))}
              </div>
            )}
          </section>
        </div>
        <p className="quiet-note">
          Kiểm tra trong lượt học giúp lên lịch ôn. Bài kiểm tra qua bài sẽ được bổ sung ở giai đoạn sau.
        </p>
      </div>
    );
  }
  return (
    <div className="page">
      <Empty as="h1" title="Không tìm thấy bài này">
        <Link className="button primary" href="/lessons">
          Về danh sách bài
        </Link>
      </Empty>
    </div>
  );
}
