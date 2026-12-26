"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, X, Volume2 } from "@/shared/icons";
import { useApp } from "../state/provider";
import { useWord } from "../app/context";
import { useEnglishVoices } from "../lib/use-english-voices";
import { cancelSpeech, speak } from "../lib/speech";
import { containsForm, type ContextQuestion, type ContextText } from "../domain/context";
import type { Word } from "../domain/types";
import { ProgressBar } from "../shared/ui";
import "./context-exercise.css";

function StudyFrame({ title, children }: { title: string; children: React.ReactNode }) {
  const { data } = useApp();
  const session = data.session!;
  return (
    <div className="page study-page context-stage">
      <div className="study-top">
        <Link className="back-link" href="/" aria-keyshortcuts="Escape">
          Thoát
        </Link>
        <span>
          {session.index + 1}/{session.questions.length}
        </span>
      </div>
      <ProgressBar value={(session.index / session.questions.length) * 100} label="Tiến độ lượt học" />
      <h1 tabIndex={-1}>{title}</h1>
      <div className="study-card context-card">{children}</div>
    </div>
  );
}
export function ContextPrelude({ context, words }: { context: ContextText; words: readonly Word[] }) {
  const { advance, busy } = useApp();
  const inspect = useWord();
  const forms = context.targets.flatMap((target) => target.forms).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${forms.map((form) => form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}])`,
    "giu",
  );
  return (
    <StudyFrame title="Đọc đoạn trước khi học">
      <h2>{context.title}</h2>
      <p className="muted">Bấm vào từ được gạch chân để xem nghĩa.</p>
      <p className="context-body" lang="en">
        {context.body.split(pattern).map((part, index) => {
          const target = context.targets.find((item) =>
            item.forms.some((form) => form.toLowerCase() === part.toLowerCase()),
          );
          const word = target && words.find((item) => item.id === target.wordId);
          return word ? (
            <button className="context-term" key={index} onClick={() => inspect(word)}>
              {part}
            </button>
          ) : (
            part
          );
        })}
      </p>
      <button className="button primary" disabled={busy} onClick={() => void advance()}>
        Đã đọc, học từ
      </button>
    </StudyFrame>
  );
}
export function ContextExercise({ question }: { question: ContextQuestion }) {
  const { data, answer, advance, busy } = useApp();
  const session = data.session!,
    context = question.context!;
  const voices = useEnglishVoices();
  const [input, setInput] = useState("");
  const [models, setModels] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const feedback = session.phase === "feedback" ? session.feedback : null;
  const writing = question.kind === "write-sentence";
  const listening = question.kind === "listen-question";
  const titles = {
    "passage-question": "Đọc hiểu",
    "email-cloze": "Điền từ vào email",
    collocation: "Từ đi cùng nhau",
    "response-choice": "Chọn câu đáp",
    "listen-question": "Nghe và trả lời",
    "write-sentence": "Tự viết câu",
  };
  useEffect(() => {
    if (feedback) next.current?.focus({ preventScroll: true });
    else (inputRef.current ?? firstChoice.current)?.focus({ preventScroll: true });
    return cancelSpeech;
  }, [feedback, models]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        busy ||
        feedback ||
        document.querySelector("[role=dialog]")
      )
        return;
      if ((event.target as Element)?.closest("input, textarea, select, [contenteditable=true]")) return;
      const index = /^[1-4]$/.test(event.key) ? Number(event.key) - 1 : -1;
      if (question.options[index]) {
        event.preventDefault();
        void answer(question.options[index]);
      }
      if (listening && event.key.toLowerCase() === "r") {
        event.preventDefault();
        speak(context.body);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, busy, feedback, question.options, listening, context.body]);
  const showModels = () => {
    const target = context.targets.find((item) => item.wordId === question.wordId)!;
    if (input.trim().split(/\s+/).length < 4 || !containsForm(input, target.forms))
      return setError("Viết câu ít nhất 4 từ, có từ đích hoặc dạng từ đã học.");
    setError("");
    setModels(true);
  };
  return (
    <StudyFrame title={titles[question.kind]}>
      <p className="muted">Luyện thêm trong ngữ cảnh · không đổi lịch ôn</p>
      {question.kind === "passage-question" && (
        <p className="context-body" lang="en">
          {context.body}
        </p>
      )}
      {listening && (
        <div className="context-listening">
          {voices.length > 0 ? (
            <>
              <button className="button secondary" onClick={() => speak(context.body)}>
                <Volume2 size={18} aria-hidden="true" />
                Nghe đoạn <span className="sr-only">(R)</span>
              </button>
              <details>
                <summary>Xem bản chữ</summary>
                <p className="context-body" lang="en">
                  {context.body}
                </p>
              </details>
            </>
          ) : (
            <>
              <p className="muted">Thiết bị chưa có giọng tiếng Anh. Bạn có thể đọc bản chữ.</p>
              <p className="context-body" lang="en">
                {context.body}
              </p>
            </>
          )}
        </div>
      )}
      {question.kind === "email-cloze" ? (
        <p className="context-body" lang="en">
          {question.prompt}
        </p>
      ) : (
        <h2 lang={writing ? "vi" : "en"}>{question.prompt}</h2>
      )}
      {!feedback &&
        !models &&
        (question.options.length ? (
          <div className="context-choices">
            {question.options.map((option, index) => (
              <button
                key={option}
                ref={index === 0 ? firstChoice : undefined}
                className="answer-option"
                disabled={busy}
                onClick={() => void answer(option)}
              >
                <span>{index + 1}</span>
                <span lang="en">{option}</span>
              </button>
            ))}
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (writing) showModels();
              else if (input.trim()) void answer(input);
            }}
          >
            <label htmlFor="context-answer">{writing ? "Câu của bạn" : "Đáp án của bạn"}</label>
            <textarea
              id="context-answer"
              ref={inputRef}
              rows={writing ? 3 : 1}
              maxLength={writing ? 1000 : 200}
              lang="en"
              autoCapitalize="off"
              spellCheck={false}
              value={input}
              disabled={busy}
              onChange={(event) => {
                setInput(event.target.value);
                setError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            {error && (
              <p role="alert" className="inline-error">
                {error}
              </p>
            )}
            <button type="submit" className="button primary" disabled={busy || !input.trim()}>
              {writing ? "Xem câu mẫu" : "Kiểm tra"}
            </button>
          </form>
        ))}
      {writing && (models || feedback) && (
        <section className="context-models">
          <p lang="en">{feedback?.input ?? input}</p>
          <h3>Hai câu mẫu</h3>
          <ul>
            {context.models!.map((model) => (
              <li key={model} lang="en">
                {model}
              </li>
            ))}
          </ul>
          {!feedback && (
            <>
              <p>So sánh cách dùng từ, rồi tự đánh giá câu của bạn.</p>
              <div className="context-assessment">
                {(
                  [
                    ["again", "Cần viết lại"],
                    ["okay", "Tạm ổn"],
                    ["confident", "Tự tin"],
                  ] as const
                ).map(([value, label], index) => (
                  <button
                    key={value}
                    ref={index === 0 ? firstChoice : undefined}
                    className="button secondary"
                    disabled={busy}
                    onClick={() => void answer([input, value])}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button className="text-link" onClick={() => setModels(false)}>
                Sửa câu
              </button>
            </>
          )}
        </section>
      )}
      {feedback && (
        <div className="context-feedback" role="status">
          {writing ? (
            <p>Đã lưu câu và tự đánh giá của bạn.</p>
          ) : (
            <p className={feedback.correct ? "is-correct" : "needs-practice"}>
              {feedback.correct ? <Check aria-hidden="true" size={20} /> : <X aria-hidden="true" size={20} />}{" "}
              {feedback.correct ? "Đúng" : `Chưa đúng · ${feedback.answer}`}
            </p>
          )}
          <button ref={next} className="button primary" disabled={busy} onClick={() => void advance()}>
            Tiếp theo
          </button>
        </div>
      )}
    </StudyFrame>
  );
}
