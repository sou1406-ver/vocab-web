"use client";
import { useState } from "react";
import { bookById } from "../data/catalog";
import { passageFor, validPassage, type Passage } from "../data/passages";
import { useEditActions } from "./AdminContent";
import { validatePassage } from "../../scripts/lib/passage-content.mjs";
import "../components/context-exercise.css";

export default function AdminPassages() {
  const book = bookById("toeic-600")!;
  const [lesson, setLesson] = useState(1);
  const [source, setSource] = useState(() => JSON.stringify(passageFor(book, 1, true), null, 2));
  const [error, setError] = useState("");
  const { busy, message, run } = useEditActions();
  let preview: Passage | undefined;
  try {
    const parsed = JSON.parse(source);
    if (validPassage(parsed, book)) preview = parsed;
  } catch {
    /* Show validation errors on save. */
  }
  const save = async (status: Passage["status"]) => {
    setError("");
    try {
      const passage = { ...JSON.parse(source), status };
      validatePassage(passage, book.catalog.words);
      if (passage.lessonId !== lesson || !validPassage(passage, book))
        throw new Error("ID và số bài phải khớp với bài đang chọn.");
      const saved = await run(
        (api, uid) =>
          api.saveContentEdit(
            { kind: "exercise", bookId: book.id, target: passage.id, data: passage, hidden: false, lessonId: lesson },
            uid,
          ),
        status === "reviewed"
          ? "Đã duyệt passage. Người học có thể dùng từ lượt tiếp theo."
          : "Đã lưu bản nháp. Passage không hiện cho người học.",
      );
      if (saved) setSource(JSON.stringify(passage, null, 2));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Passage chưa hợp lệ.");
    }
  };
  return (
    <section className="panel" aria-labelledby="passage-review-title">
      <h2 id="passage-review-title">Duyệt ngữ cảnh</h2>
      <p className="muted">
        Kiểm tra nghĩa được dạy, câu hỏi nội dung và câu đáp trước khi duyệt. Chỉ bản đã duyệt xuất hiện cho người học.
      </p>
      <label className="admin-field">
        Bài học
        <select
          value={lesson}
          onChange={(event) => {
            const id = Number(event.target.value);
            setLesson(id);
            setSource(JSON.stringify(passageFor(book, id, true), null, 2));
            setError("");
          }}
        >
          <option value={1}>Bài 1 · Contracts</option>
          <option value={19}>Bài 19 · Invoices</option>
        </select>
      </label>
      <label className="admin-field">
        Nội dung passage (JSON)
        <textarea rows={18} value={source} onChange={(event) => setSource(event.target.value)} spellCheck={false} />
      </label>
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
      {message && <p role={message.tone === "error" ? "alert" : "status"}>{message.text}</p>}
      <div className="context-assessment">
        <button className="button secondary" disabled={busy} onClick={() => void save("draft")}>
          Lưu bản nháp
        </button>
        <button className="button primary" disabled={busy || !preview} onClick={() => void save("reviewed")}>
          Duyệt passage
        </button>
      </div>
      {preview && (
        <section aria-label="Xem trước passage">
          <h3>{preview.title}</h3>
          <p className="muted">
            {preview.status === "draft" ? "Bản nháp" : "Đã duyệt"} · {preview.text.trim().split(/\s+/).length} từ ·{" "}
            {preview.targets.length} từ đích
          </p>
          <p className="context-body" lang="en">
            {preview.text}
          </p>
          <p>
            {preview.targets
              .map((target) => `${target.wordId}${target.senseId ? ` / ${target.senseId}` : " / nghĩa hiện có"}`)
              .join(" · ")}
          </p>
          {[
            ["Đọc hiểu", preview.questions],
            ["Nghe hiểu", preview.listening.questions],
            ["Email điền từ", preview.clozes],
            ["Cụm từ từ patterns", preview.collocations],
            ["Câu đáp", preview.responses],
          ].map(([title, list]) => (
            <details key={String(title)}>
              <summary>{String(title)}</summary>
              <ul>
                {(list as Passage["questions"]).map((q) => (
                  <li key={q.id}>
                    <p lang="en">{q.prompt}</p>
                    <p lang="en">{q.answer}</p>
                  </li>
                ))}
              </ul>
            </details>
          ))}
          <details>
            <summary>Script nghe</summary>
            <p className="context-body" lang="en">
              {preview.listening.script}
            </p>
          </details>
        </section>
      )}
    </section>
  );
}
