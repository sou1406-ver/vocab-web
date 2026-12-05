"use client";

import { useState } from "react";
import { validateLessonContent } from "../../scripts/lib/lesson-content.mjs";
import { bookById } from "../data/catalog";
import { lessonPilotFor } from "../data/lesson-pilot";
import {
  lessonLabels,
  lessonStages,
  type LessonPilot,
  type LessonStage,
  type LessonStatus,
} from "../domain/lesson-pilot";
import { useEditActions } from "./AdminContent";

export default function AdminLessonPilot() {
  const book = bookById("toeic-600")!;
  const [lesson, setLesson] = useState(1);
  const [section, setSection] = useState<LessonStage>("words");
  const [source, setSource] = useState(() => JSON.stringify(lessonPilotFor(book, 1) ?? {}, null, 2));
  const [error, setError] = useState("");
  const { busy, message, run } = useEditActions();
  const save = async (status: LessonStatus) => {
    setError("");
    try {
      const payload = JSON.parse(source) as LessonPilot;
      if (payload.lesson !== lesson) throw new Error("Số bài trong dữ liệu phải khớp với bài đang chọn.");
      payload[section].status = status;
      validateLessonContent(payload, book.catalog.words);
      const saved = await run(
        (api, uid) =>
          api.saveContentEdit(
            {
              kind: "exercise",
              bookId: book.id,
              target: `lesson-pilot:${lesson}`,
              data: payload,
              hidden: false,
              lessonId: lesson,
            },
            uid,
          ),
        status === "reviewed"
          ? `Đã duyệt ${lessonLabels[section]}.`
          : `Đã chuyển ${lessonLabels[section]} về bản nháp.`,
      );
      if (saved) setSource(JSON.stringify(payload, null, 2));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Dữ liệu pilot chưa hợp lệ.");
    }
  };
  return (
    <section className="panel" aria-labelledby="lesson-pilot-admin">
      <h2 id="lesson-pilot-admin">Duyệt bài học 5 chặng</h2>
      <label className="admin-field">
        Bài học
        <select
          value={lesson}
          disabled={busy}
          onChange={(event) => {
            const id = Number(event.target.value);
            setLesson(id);
            setSource(JSON.stringify(lessonPilotFor(book, id) ?? {}, null, 2));
            setError("");
          }}
        >
          <option value={1}>1 · Contracts</option>
          <option value={2}>2 · Marketing</option>
        </select>
      </label>
      <label className="admin-field">
        Chặng đang duyệt
        <select value={section} disabled={busy} onChange={(event) => setSection(event.target.value as LessonStage)}>
          {lessonStages.map((stage) => (
            <option key={stage} value={stage}>
              {lessonLabels[stage]}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        Nội dung bài học
        <textarea
          rows={18}
          value={source}
          disabled={busy}
          onChange={(event) => setSource(event.target.value)}
          spellCheck={false}
        />
      </label>
      <div className="button-row">
        <button className="button primary" disabled={busy} type="button" onClick={() => void save("reviewed")}>
          Duyệt chặng đã chọn
        </button>
        <button className="button secondary" disabled={busy} type="button" onClick={() => void save("draft")}>
          Lưu chặng là bản nháp
        </button>
      </div>
      {message && <p role={message.tone === "error" ? "alert" : "status"}>{message.text}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
