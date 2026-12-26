"use client";
import { useEffect, useRef, useState } from "react";
import { wordsById } from "../../data/catalog";
import { loadPart5Pool, pickPart5 } from "../../data/daily";
import type { Part5Item } from "../../data/part5";
import { DAILY_SIZE } from "../../domain/daily";
import { normalizeAnswer } from "../../domain/learning";
import { Icon } from "../../shared/ui";
import { DailyFrame, DailyResult } from "./DailyFrame";
import { useDailySet, type PickDaily } from "./use-daily-set";

const pick: PickDaily<Part5Item> = async (book, snapshot, lessons, seed) =>
  pickPart5(await loadPart5Pool(book, lessons), book, snapshot, lessons, seed);

const filled = ({ question }: Part5Item) => question.prompt.replace(/_{3,}/, question.answer);

/** Packs from the old lessons have no written explanation, so the word family is shown as it stands in the book. */
function Explanation({ item }: { item: Part5Item }) {
  const word = wordsById.get(item.question.wordId);
  return (
    <>
      {item.vi && <p>{item.vi}</p>}
      {item.why ? (
        <p>{item.why}</p>
      ) : (
        word && (
          <p>
            Họ từ:{" "}
            <span lang="en">
              {(word.family.length ? word.family : [word]).map(({ text, pos }) => `${text} (${pos})`).join(", ")}
            </span>
          </p>
        )
      )}
      {word && (
        <p className="muted">
          <strong lang="en">{word.text}</strong>: {word.meaning}
        </p>
      )}
    </>
  );
}

export function Part5() {
  const { set, save, busy, error, logged } = useDailySet<Part5Item, string>("part-5", pick);
  const [step, setStep] = useState<number>();
  const next = useRef<HTMLButtonElement>(null);
  const answered = set?.answers.length ?? 0;
  const at = step ?? answered;
  const item = set?.items[at];
  const answer = set?.answers[at];
  useEffect(() => {
    if (answer !== undefined) next.current?.focus();
  }, [answer]);

  if (!set)
    return (
      <p className="page-loading" role="status">
        Đang chọn câu cho hôm nay…
      </p>
    );
  if (!answered && logged.length >= DAILY_SIZE)
    return (
      <DailyFrame kind="part-5" step={DAILY_SIZE} error={error}>
        <DailyResult kind="part-5" correct={logged.filter(({ correct }) => correct).length} />
      </DailyFrame>
    );
  if (!item) {
    const right = set.items.map(({ question }, index) => question.answer === set.answers[index]);
    return (
      <DailyFrame kind="part-5" step={DAILY_SIZE} error={error}>
        <DailyResult kind="part-5" correct={right.filter(Boolean).length}>
          <ul className="daily-review">
            {set.items.map((entry, index) => (
              <li key={entry.question.sourceId}>
                <span className={right[index] ? "daily-right" : "daily-wrong"}>
                  <Icon name={right[index] ? "check" : "close"} size={18} />
                  <span className="sr-only">{right[index] ? "Đúng:" : "Sai:"}</span>
                </span>
                <span lang="en">{filled(entry)}</span>
              </li>
            ))}
          </ul>
        </DailyResult>
      </DailyFrame>
    );
  }
  const { question } = item;
  const correct = answer !== undefined && normalizeAnswer(answer) === normalizeAnswer(question.answer);
  const [before, after] = question.prompt.split(/_{3,}/);
  return (
    <DailyFrame kind="part-5" step={at} error={error}>
      <section className="panel daily-card" key={question.sourceId}>
        <h2 className="daily-prompt" lang="en">
          {before}
          {answer === undefined ? (
            <span className="daily-gap">
              <span className="sr-only">chỗ trống</span>
            </span>
          ) : (
            <mark className="ui-example-target">{question.answer}</mark>
          )}
          {after}
        </h2>
        <div className="answer-options">
          {question.options.map((option, index) => (
            <button
              key={option}
              type="button"
              lang="en"
              className={`answer-option${answer !== undefined && option === question.answer ? " correct-option" : ""}${answer === option && !correct ? " wrong-option" : ""}`}
              disabled={busy || answer !== undefined}
              onClick={() => {
                setStep(at);
                void save(question, option, option);
              }}
            >
              <span aria-hidden="true">{String.fromCharCode(65 + index)}</span>
              {option}
            </button>
          ))}
        </div>
        {answer !== undefined && (
          <>
            <div className="daily-explain" role="status">
              <p className={correct ? "daily-right" : "daily-wrong"}>
                <strong>{correct ? "Đúng rồi" : `Chưa đúng. Đáp án là ${question.answer}`}</strong>
              </p>
              <Explanation item={item} />
            </div>
            <div className="daily-actions">
              <button ref={next} type="button" className="button primary" onClick={() => setStep(at + 1)}>
                {at + 1 < DAILY_SIZE ? "Câu tiếp theo" : "Xem kết quả"}
              </button>
            </div>
          </>
        )}
      </section>
    </DailyFrame>
  );
}
