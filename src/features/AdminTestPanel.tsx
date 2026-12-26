"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CultivationAvatar } from "../components/CultivationAvatar";
import { activeBook, bookById, books, wordsById, type Book } from "../data/catalog";
import { exerciseEntry, loadClozeLesson } from "../data/cloze";
import { contextQuestions, passageFor, writingQuestions } from "../data/passages";
import { needsAuthoredPack, previewFormats, previewQuestions, type PreviewFormat } from "../data/preview-questions";
import { withReviewSentences } from "../data/review-sentences";
import {
  atLessonStage,
  beforeRealm,
  emptyTestSnapshot,
  lessonStages,
  testPresets,
  testSnapshot,
  withDailyDone,
  type LessonStage,
  type TestPreset,
} from "../data/test-states";
import { cultivationRealms } from "../domain/cultivation";
import { hasDaily } from "../domain/daily";
import { beginExerciseSession, beginSkillReview } from "../domain/learning";
import type { SimulatedProgress } from "../domain/simulate";
import type { Question, Snapshot } from "../domain/types";
import { useApp, useTestMode } from "../state/provider";
import { wordOverview } from "./word-overview";
import "./admin-test-panel.css";

type Practice = PreviewFormat | "writing" | "context";
const practices: readonly (readonly [Practice, string])[] = [
  ...previewFormats,
  ["writing", "Đặt câu"],
  ["context", "Đọc đoạn văn"],
];
const fields: [keyof SimulatedProgress, string][] = [
  ["learned", "Từ đã học"],
  ["due", "Từ đến hạn ôn"],
  ["introducedToday", "Từ mới học hôm nay"],
  ["streak", "Chuỗi ngày"],
];
const pages: readonly (readonly [string, string])[] = [
  ["Hôm nay", "/"],
  ["Bài học", "/lessons"],
  ["Trang một bài", "lesson"],
  ["Luyện tập", "/practice"],
  ["Thư viện", "/library"],
  ["Kiến thức", "/knowledge"],
  ["Gốc từ", "/roots"],
  ["Tiến độ", "/progress"],
  ["Bảng tu luyện", "/leaderboard"],
  ["Thử thách", "/daily"],
  ["Cài đặt", "/settings"],
  ["Trang không tồn tại", "/khong-co-trang-nay"],
];
const streaks = [0, 1, 3, 7, 30];
const presetIds = Object.keys(testPresets) as TestPreset[];

/** Opens any screen or state at once. Every button starts test mode, so real progress is never involved. */
export default function AdminTestPanel() {
  const { data } = useApp();
  const testMode = useTestMode();
  const router = useRouter();
  const [bookId, setBookId] = useState(activeBook(data.settings).id);
  const book = bookById(bookId) ?? books[0];
  const [lessonId, setLessonId] = useState(1);
  const lesson = book.catalog.lessons.find(({ id }) => id === lessonId) ?? book.catalog.lessons[0];
  const [stage, setStage] = useState<LessonStage>("guess");
  const [practice, setPractice] = useState<Practice>("recall");
  const [form, setForm] = useState<SimulatedProgress>(testPresets.steady.values);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { settings } = data;

  const go = (snapshot: Snapshot, path: string) => {
    testMode.open(snapshot);
    router.push(path);
  };
  const attempt = async (task: () => void | Promise<void>) => {
    setError("");
    setLoading(true);
    try {
      await task();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chưa mở được màn này.");
    } finally {
      setLoading(false);
    }
  };
  const steady = (target: Book = book) => testSnapshot(settings, target, testPresets.steady.values);

  const openStage = () =>
    attempt(() => {
      const snapshot = atLessonStage(emptyTestSnapshot(settings, book), book, lesson.id, stage);
      if (!snapshot) throw new Error("Bài này không có bước đã chọn. Hãy thử bước hoặc bài khác.");
      go(snapshot, "/study");
    });
  const openPractice = () =>
    attempt(async () => {
      const label = practices.find(([id]) => id === practice)![1];
      const id = crypto.randomUUID();
      const questions = await practiceQuestions(practice, book, lesson.id, id);
      if (!questions.length) throw new Error("Bài này chưa có câu cho dạng đã chọn.");
      const snapshot = beginExerciseSession(steady(), book.catalog, questions, `${label} · ${lesson.title}`, id);
      go(
        { ...snapshot, session: { ...snapshot.session!, returnTo: `/books/${book.id}/lessons/${lesson.id}` } },
        "/study",
      );
    });
  const openReview = () =>
    attempt(() => {
      const snapshot = steady();
      const { reviews, byItemId } = wordOverview(book.catalog.words, snapshot, Date.now());
      const items = reviews.due.flatMap(({ wordId, skill }) => {
        const word = byItemId.get(wordId);
        return word ? [{ word, skill }] : [];
      });
      const id = crypto.randomUUID();
      const review = beginSkillReview(snapshot, book.catalog, items, "Ôn từ đến hạn", id, Date.now(), true);
      go(
        withReviewSentences(
          review,
          snapshot,
          items.map(({ word }) => word),
        ),
        "/study",
      );
    });
  const daily = books.find(({ id }) => hasDaily(id))!;

  return (
    <div className="admin-stack">
      <section className="panel" aria-labelledby="test-data-title">
        <h2 id="test-data-title">Mở cả web với dữ liệu giả</h2>
        <p className="muted">
          Bấm nút nào ở trang này cũng bật chế độ thử, chỉ trong tab này. Tiến độ thật, bảng xếp hạng và đồng bộ không
          đổi. Bấm Thoát ở góc màn hình để về dữ liệu thật.
        </p>
        <Choice label="Lộ trình">
          {books.map(({ id, shortTitle }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === book.id}
              onClick={() => {
                setBookId(id);
                setLessonId(1);
              }}
            >
              {hasDaily(id) ? "TOEIC" : shortTitle}
            </button>
          ))}
        </Choice>
        <div className="admin-presets">
          {presetIds.map((id) => (
            <button
              key={id}
              type="button"
              className="button secondary"
              onClick={() => go(testSnapshot(settings, book, testPresets[id].values), "/")}
            >
              {testPresets[id].label}
            </button>
          ))}
        </div>
        <form
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            go(testSnapshot(settings, book, form), "/");
          }}
        >
          {fields.map(([key, label]) => (
            <label key={key} className="admin-field">
              {label}
              <input
                type="number"
                min={0}
                max={key === "streak" ? 3650 : wordsById.size}
                value={form[key]}
                onChange={(event) => setForm({ ...form, [key]: Number(event.target.value) })}
              />
            </label>
          ))}
          <button className="button primary" type="submit">
            Mở trang Hôm nay
          </button>
        </form>
      </section>

      <section className="panel" aria-labelledby="test-lesson-title">
        <h2 id="test-lesson-title">Học và luyện</h2>
        <label className="admin-field test-lesson">
          Bài học
          <select value={lesson.id} onChange={(event) => setLessonId(Number(event.target.value))}>
            {book.catalog.lessons.map((item) => (
              <option key={item.id} value={item.id}>
                Bài {item.id} · {item.title}
              </option>
            ))}
          </select>
        </label>
        <div className="test-launch">
          <label className="admin-field">
            Bước trong lượt học
            <select value={stage} onChange={(event) => setStage(event.target.value as LessonStage)}>
              {lessonStages.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="button primary" type="button" disabled={loading} onClick={() => void openStage()}>
            Mở bước này
          </button>
          <label className="admin-field">
            Dạng luyện thêm
            <select value={practice} onChange={(event) => setPractice(event.target.value as Practice)}>
              {practices.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="button primary" type="button" disabled={loading} onClick={() => void openPractice()}>
            Mở dạng này
          </button>
        </div>
        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}
        <div className="admin-presets">
          <button type="button" className="button secondary" disabled={loading} onClick={() => void openReview()}>
            Lượt ôn từ đến hạn
          </button>
          <button type="button" className="button secondary" onClick={() => go(steady(daily), "/daily/part-5")}>
            Part 5 hôm nay
          </button>
          <button type="button" className="button secondary" onClick={() => go(steady(daily), "/daily/dictation")}>
            Nghe chép hôm nay
          </button>
          <button
            type="button"
            className="button secondary"
            onClick={() =>
              go(withDailyDone(withDailyDone(steady(daily), daily, "part-5"), daily, "dictation"), "/daily")
            }
          >
            Thử thách đã làm xong
          </button>
        </div>
        <p className="muted">
          Thử thách chỉ có ở lộ trình TOEIC. Muốn xem bộ câu ngày mai, bấm Qua ngày mới ở góc màn hình.
        </p>
      </section>

      <section className="panel" aria-labelledby="test-realm-title">
        <h2 id="test-realm-title">Cảnh giới và chuỗi ngày</h2>
        <p className="muted">Đột phá: mở một câu, trả lời đúng là lên cảnh giới đó.</p>
        <ul className="test-realms">
          {cultivationRealms.map((realm, index) => (
            <li key={realm.name}>
              <CultivationAvatar words={realm.words} seed={settings.avatarSeed ?? "Vocab guest"} decorative />
              <strong>{realm.name}</strong>
              <button
                type="button"
                className="button secondary"
                aria-label={`Xem ${realm.name}`}
                onClick={() =>
                  go(
                    testSnapshot(settings, book, { learned: realm.words, due: 0, streak: 3, introducedToday: 0 }),
                    "/leaderboard",
                  )
                }
              >
                Xem
              </button>
              {index > 0 && (
                <button
                  type="button"
                  className="button secondary"
                  aria-label={`Đột phá lên ${realm.name}`}
                  onClick={() => go(beforeRealm(settings, book, index), "/study")}
                >
                  Đột phá
                </button>
              )}
            </li>
          ))}
        </ul>
        <Choice label="Chuỗi ngày">
          {streaks.map((streak) => (
            <button
              key={streak}
              type="button"
              onClick={() => go(testSnapshot(settings, book, { ...testPresets.steady.values, streak }), "/")}
            >
              {streak} ngày
            </button>
          ))}
        </Choice>
      </section>

      <section className="panel" aria-labelledby="test-pages-title">
        <h2 id="test-pages-title">Từng trang, từng trạng thái</h2>
        <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Bảng mở nhanh các trang">
          <table className="admin-table test-pages">
            <thead>
              <tr>
                <th scope="col">Trang</th>
                {presetIds.map((id) => (
                  <th key={id} scope="col">
                    {testPresets[id].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pages.map(([label, path]) => (
                <tr key={path}>
                  <th scope="row">{label}</th>
                  {presetIds.map((id) => (
                    <td key={id}>
                      <button
                        type="button"
                        className="button secondary"
                        aria-label={`${label}, ${testPresets[id].label}`}
                        onClick={() =>
                          go(
                            testSnapshot(settings, book, testPresets[id].values),
                            path === "lesson" ? `/books/${book.id}/lessons/${lesson.id}` : path,
                          )
                        }
                      >
                        Mở
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="test-choice">
      <span aria-hidden="true">{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

async function practiceQuestions(practice: Practice, book: Book, lessonId: number, seed: string): Promise<Question[]> {
  const lesson = book.catalog.lessons.find(({ id }) => id === lessonId)!;
  if (practice === "writing") {
    const words = book.catalog.words.filter((word) => word.lesson === lessonId).slice(0, 5);
    return writingQuestions(book, words);
  }
  if (practice === "context") {
    const passage = passageFor(book, lessonId, true);
    return passage ? contextQuestions(passage, book) : [];
  }
  const authored =
    needsAuthoredPack(practice) && exerciseEntry(book, lessonId)?.count ? await loadClozeLesson(book, lessonId) : [];
  return previewQuestions(practice, book, lesson, authored, seed);
}
