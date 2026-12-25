"use client";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { wordsById } from "../../data/catalog";
import { blankText, checkBlanks, dictationQuestion, pickDictation, type DictationItem } from "../../data/daily";
import { DAILY_SIZE } from "../../domain/daily";
import { Icon } from "../../shared/ui";
import { DailyFrame, DailyResult } from "./DailyFrame";
import { LineAudio } from "./LineAudio";
import { useDailySet } from "./use-daily-set";

const allRight = (item: DictationItem, answer: readonly string[] = []) => checkBlanks(item, answer).every(Boolean);

export function Dictation() {
  const { set, save, busy, error, logged } = useDailySet<DictationItem, string[]>("dictation", pickDictation);
  const [step, setStep] = useState<number>();
  const answered = set?.answers.length ?? 0;
  const at = step ?? answered;
  const item = set?.items[at];

  if (!set)
    return (
      <p className="page-loading" role="status">
        Đang chọn câu cho hôm nay…
      </p>
    );
  if (!answered && logged.length >= DAILY_SIZE)
    return (
      <DailyFrame kind="dictation" step={DAILY_SIZE} error={error}>
        <DailyResult kind="dictation" correct={logged.filter(({ correct }) => correct).length} />
      </DailyFrame>
    );
  if (!item)
    return (
      <DailyFrame kind="dictation" step={DAILY_SIZE} error={error}>
        <DailyResult
          kind="dictation"
          correct={set.items.filter((entry, index) => allRight(entry, set.answers[index])).length}
        >
          <ul className="daily-review">
            {set.items.map((entry, index) => {
              const right = allRight(entry, set.answers[index]);
              return (
                <li key={entry.sourceId}>
                  <span className={right ? "daily-right" : "daily-wrong"}>
                    <Icon name={right ? "check" : "close"} size={18} />
                    <span className="sr-only">{right ? "Đúng:" : "Sai:"}</span>
                  </span>
                  <span lang="en">{entry.en}</span>
                </li>
              );
            })}
          </ul>
        </DailyResult>
      </DailyFrame>
    );
  return (
    <DailyFrame kind="dictation" step={at} error={error}>
      <Line
        key={item.sourceId}
        item={item}
        answer={set.answers[at]}
        busy={busy}
        last={at + 1 === DAILY_SIZE}
        onCheck={(typed) => {
          setStep(at);
          void save(dictationQuestion(item), typed[item.target], typed);
        }}
        onNext={() => setStep(at + 1)}
      />
    </DailyFrame>
  );
}

function Line({
  item,
  answer,
  busy,
  last,
  onCheck,
  onNext,
}: {
  item: DictationItem;
  answer?: string[];
  busy: boolean;
  last: boolean;
  onCheck: (typed: string[]) => void;
  onNext: () => void;
}) {
  const [typed, setTyped] = useState(() => item.blanks.map(() => ""));
  const next = useRef<HTMLButtonElement>(null);
  const texts = blankText(item);
  const right = answer && checkBlanks(item, answer);
  const word = wordsById.get(item.wordId);
  useEffect(() => {
    if (answer) next.current?.focus();
  }, [answer]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!answer && typed.some((text) => text.trim())) onCheck(typed);
  };
  return (
    <section className="panel daily-card">
      <LineAudio item={item} />
      <form className="daily-form" onSubmit={submit}>
        <h2 className="daily-label">{answer ? "Câu đầy đủ" : "Điền từ còn thiếu"}</h2>
        <p className="daily-line" lang="en">
          {item.blanks.map(({ start }, index) => (
            <Fragment key={start}>
              {item.en.slice(index ? item.blanks[index - 1].end : 0, start)}
              {right ? (
                <span className={right[index] ? "daily-right" : "daily-wrong"}>
                  {!right[index] && answer[index].trim() && (
                    <>
                      <span className="sr-only">Bạn gõ</span>
                      <del>{answer[index].trim()}</del>{" "}
                    </>
                  )}
                  <strong>{texts[index]}</strong>
                </span>
              ) : (
                <input
                  value={typed[index]}
                  style={{ inlineSize: `calc(${Math.max(4, texts[index].length)}ch + 28px)` }}
                  aria-label={`Từ còn thiếu ${index + 1}, ${texts[index].length} ký tự`}
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={({ target }) =>
                    setTyped((all) => all.map((text, other) => (other === index ? target.value : text)))
                  }
                />
              )}
            </Fragment>
          ))}
          {item.en.slice(item.blanks.at(-1)!.end)}
        </p>
        {!answer && (
          <div className="daily-actions">
            <button className="button primary" disabled={busy || !typed.some((text) => text.trim())}>
              Kiểm tra
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => onCheck(item.blanks.map(() => ""))}
            >
              Chịu, xem đáp án
            </button>
          </div>
        )}
      </form>
      {right && (
        <>
          <div className="daily-explain" role="status">
            <p>
              <strong>
                Đúng {right.filter(Boolean).length}/{right.length} từ
              </strong>
            </p>
            <p>{item.vi}</p>
            {word && (
              <p className="muted">
                <strong lang="en">{word.text}</strong>: {word.meaning}
              </p>
            )}
            {item.film && <p className="muted">Nguồn: {item.film.source}</p>}
          </div>
          <div className="daily-actions">
            <button ref={next} type="button" className="button primary" onClick={onNext}>
              {last ? "Xem kết quả" : "Câu tiếp theo"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
