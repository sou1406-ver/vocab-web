"use client";
import { useRef, useState } from "react";
import { Check, X } from "@/shared/icons";
import type { QuizQuestion } from "./articles";

/** Practice only: nothing here is saved, so it never changes progress or the review schedule. */
export function ArticleQuiz({ questions, promptLang = "en" }: { questions: QuizQuestion[]; promptLang?: string }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const prompt = useRef<HTMLParagraphElement>(null);
  const question = questions[index];
  const choice = picked[index];
  const score = questions.filter(({ answer }, i) => picked[i] === answer).length;
  const go = (to: number) => {
    setIndex(to);
    requestAnimationFrame(() => prompt.current?.focus({ preventScroll: true }));
  };
  return (
    <section className="article-quiz" aria-labelledby="article-quiz-title">
      <header>
        <h2 id="article-quiz-title">Thử hiểu bài</h2>
        <span>{question ? `Câu ${index + 1}/${questions.length}` : "Xong"}</span>
      </header>
      {question ? (
        <>
          <p className="article-quiz-prompt" lang={promptLang} ref={prompt} tabIndex={-1}>
            {question.prompt}
          </p>
          <div className="answer-options">
            {question.options.map((option, optionIndex) => {
              const right = choice !== undefined && option === question.answer;
              const wrong = choice === option && !right;
              return (
                <button
                  key={option}
                  type="button"
                  lang={promptLang}
                  className={`answer-option${right ? " correct-option" : ""}${wrong ? " wrong-option" : ""}`}
                  disabled={choice !== undefined}
                  onClick={() => setPicked((answers) => [...answers.slice(0, index), option])}
                >
                  <span>{String.fromCharCode(65 + optionIndex)}</span>
                  {option}
                  {right && <Check aria-hidden="true" size={18} />}
                  {wrong && <X aria-hidden="true" size={18} />}
                </button>
              );
            })}
          </div>
          {choice !== undefined && (
            <div className="article-quiz-why">
              <p role="status">
                <strong>{choice === question.answer ? "Đúng rồi." : "Chưa đúng."}</strong> {question.why}
              </p>
              <button type="button" className="button secondary" onClick={() => go(index + 1)}>
                {index + 1 < questions.length ? "Câu tiếp" : "Xem kết quả"}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="article-quiz-why">
          <p className="article-quiz-prompt" ref={prompt} tabIndex={-1}>
            Bạn đúng {score}/{questions.length} câu.
          </p>
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              setPicked([]);
              go(0);
            }}
          >
            Làm lại
          </button>
        </div>
      )}
    </section>
  );
}
