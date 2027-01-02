import { useEffect, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from "react";
import type { LearnFlowStep } from "../domain/learn-flow";
import { shuffleSeeded } from "../domain/random";
import { singleWordMatch } from "../domain/word-match";
import { cancelSpeech, speak } from "../lib/speech";
import type { Clip } from "../data/clips";
import { Icon } from "../shared/ui";
import type { Word } from "../domain/types";
import { ClipPlayer } from "./ClipPlayer";
import { GuessHints, useGuessHints } from "./GuessHints";
import { FlashCards } from "./FlashCards";
import "./learn-flow-activity.css";

type ActivityStep = Exclude<LearnFlowStep, { kind: "card" }>;
type Step<K extends ActivityStep["kind"]> = Extract<ActivityStep, { kind: K }>;
type ActivityProps = {
  step: ActivityStep;
  busy: boolean;
  onDone: (missedIds?: string[]) => void;
  onGuess: (choice: string) => void;
  canSpeakEnglish: boolean;
  word?: Word;
  example?: string;
  clip?: Clip;
  examplesById?: Readonly<Record<string, string>>;
  words?: readonly Word[];
};
type FeedbackAnswer = { text: string; example?: string; lang?: string; target?: string };

function shuffleForActivity<T>(items: T[], seed: string) {
  const shuffled = shuffleSeeded(items, seed);
  if (items.length < 2 || shuffled.some((item, index) => item !== items[index])) return shuffled;
  return [...items.slice(1), items[0]];
}

export function LearnFlowActivity(props: ActivityProps) {
  const { step, busy, onDone, onGuess, canSpeakEnglish, word, example, examplesById, clip, words = [] } = props;
  switch (step.kind) {
    case "flash":
      return (
        <FlashCards
          words={step.items.flatMap(({ wordId }) => words.find(({ id }) => id === wordId) ?? [])}
          busy={busy}
          canSpeakEnglish={canSpeakEnglish}
          onDone={onDone}
        />
      );
    case "guess":
    case "choose":
    case "hear":
    case "listen":
      return <Choices {...{ step, busy, onDone, onGuess, canSpeakEnglish, word, example, clip }} />;
    case "tiles":
    case "arrange":
      return <Tiles {...{ step, busy, onDone, canSpeakEnglish, example }} />;
    case "match":
      return <Match {...{ step, busy, onDone, examplesById }} />;
    case "drag":
      return <DragToSentence {...{ step, busy, onDone, examplesById }} />;
    case "speak":
      return <Speaking {...{ step, busy, onDone, example }} />;
  }
}

export function Highlight({ text, target }: { text: string; target: string }) {
  const match = singleWordMatch(text, target);
  if (!match) return text;
  return (
    <>
      {text.slice(0, match.start)}
      <strong className="learn-target">{text.slice(match.start, match.end)}</strong>
      {text.slice(match.end)}
    </>
  );
}

export function Feedback({
  correct,
  answers = [],
  busy,
  onNext,
  title = correct ? "Chính xác!" : "Xem lại đáp án",
  children,
}: {
  correct: boolean;
  title?: string;
  children?: ReactNode;
  answers?: FeedbackAnswer[];
  busy: boolean;
  onNext: () => void;
}) {
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    next.current?.focus();
  }, []);
  useEffect(() => {
    const continueWithEnter = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.key !== "Enter" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        busy ||
        document.querySelector("dialog[open], [role='dialog']") ||
        (event.target instanceof Element &&
          event.target.closest("button, a, input, textarea, select, [contenteditable]"))
      )
        return;
      event.preventDefault();
      onNext();
    };
    window.addEventListener("keydown", continueWithEnter);
    return () => window.removeEventListener("keydown", continueWithEnter);
  }, [busy, onNext]);
  return (
    <div className="learn-feedback" data-correct={correct}>
      <div role="status">
        <p className="learn-feedback-title">
          <Icon name={correct ? "check" : "close"} size={18} />
          {title}
        </p>
        {answers.map(({ text, example, lang, target }, index) => (
          <div key={index}>
            <strong lang={lang}>{text}</strong>
            {example && example !== text && (
              <p className="learn-example" lang="en">
                <Highlight text={example} target={target ?? text} />
              </p>
            )}
          </div>
        ))}
        {children}
      </div>
      <button
        ref={next}
        type="button"
        className="button primary"
        aria-keyshortcuts="Enter"
        disabled={busy}
        onClick={onNext}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        }}
      >
        Tiếp tục{" "}
        <span className="learn-key" aria-hidden="true">
          Enter
        </span>
      </button>
    </div>
  );
}

function ListenPrompt({ answer, busy, canSpeakEnglish }: { answer: string; busy: boolean; canSpeakEnglish: boolean }) {
  const played = useRef(false);
  useEffect(
    () => () => {
      if (played.current) cancelSpeech();
    },
    [],
  );
  return (
    <div className="learn-audio">
      {canSpeakEnglish ? (
        <button
          className="button secondary learn-play"
          type="button"
          onClick={() => {
            played.current = true;
            speak(answer);
          }}
          disabled={busy}
        >
          <Icon name="sound" size={32} /> Phát âm
        </button>
      ) : (
        <p className="learn-prompt">
          <span className="muted">Bản chữ</span> <strong lang="en">{answer}</strong>
        </p>
      )}
    </div>
  );
}

function Choices({
  step,
  busy,
  canSpeakEnglish,
  word,
  example,
  clip,
  onDone,
  onGuess,
}: Pick<ActivityProps, "busy" | "canSpeakEnglish" | "word" | "example" | "clip" | "onDone" | "onGuess"> & {
  step: Step<"guess" | "choose" | "hear" | "listen">;
}) {
  const [chosen, setChosen] = useState<string>();
  const guess = step.kind === "guess";
  const hints = useGuessHints(word, step.choices, step.answer);
  const vietnamese = guess || step.kind === "hear";
  const correct = chosen === step.answer;
  const choose = (choice: string) => {
    if (!busy && chosen === undefined) setChosen(choice);
  };
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        document.querySelector("dialog[open], [role='dialog']") ||
        (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]")) ||
        !/^[1-4]$/.test(event.key)
      )
        return;
      const choice = step.choices[Number(event.key) - 1];
      if (choice !== undefined && !hints.removed.includes(choice) && chosen === undefined && !busy) {
        event.preventDefault();
        setChosen(choice);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [busy, chosen, step.choices, hints.removed]);

  return (
    <div className="learn-activity">
      {clip && <ClipPlayer clip={clip} />}
      {guess ? (
        <p className="learn-prompt" lang="en">
          <Highlight text={step.prompt} target={step.target} />
        </p>
      ) : step.kind === "choose" ? (
        <p className="learn-prompt" lang="en">
          {step.prompt.split("___")[0]}
          {chosen === undefined ? (
            <span className="learn-gap">
              <span className="sr-only">chỗ trống</span>
            </span>
          ) : (
            <strong className="learn-target">{step.answer}</strong>
          )}
          {step.prompt.split("___")[1]}
        </p>
      ) : (
        <ListenPrompt
          answer={step.kind === "hear" ? step.text : step.answer}
          busy={busy}
          canSpeakEnglish={canSpeakEnglish}
        />
      )}
      <div className="answer-options">
        {step.choices.map((choice, index) => {
          const revealed = chosen !== undefined && choice === step.answer;
          const wrong = chosen === choice && !correct;
          return (
            <button
              key={choice}
              className={`answer-option${revealed ? " correct-option" : wrong ? " wrong-option" : ""}${guess && hints.removed.includes(choice) && chosen === undefined ? " eliminated-option" : ""}`}
              type="button"
              lang={vietnamese ? "vi" : "en"}
              disabled={busy || chosen !== undefined || (guess && hints.removed.includes(choice))}
              aria-keyshortcuts={index < 4 ? String(index + 1) : undefined}
              onClick={() => choose(choice)}
            >
              <span aria-hidden="true">{index + 1}</span>
              {choice}
              {(revealed || wrong) && <Icon name={revealed ? "check" : "close"} size={18} />}
            </button>
          );
        })}
      </div>
      {guess && chosen === undefined && <GuessHints hints={hints} busy={busy} onSkip={() => onDone()} />}
      {chosen !== undefined && clip && (
        <div className="clip-explain">
          <p>{clip.line.vi}</p>
          <p>{clip.clue}</p>
          <p className="clip-source" lang="en">
            {clip.source}
          </p>
        </div>
      )}
      {chosen !== undefined && (
        <Feedback
          busy={busy}
          correct={correct}
          answers={
            correct && !(step.kind === "hear")
              ? []
              : [
                  {
                    text: step.kind === "hear" ? `${step.text}: ${step.answer}` : step.answer,
                    lang: vietnamese ? "vi" : "en",
                    example: correct || (guess && step.prompt === example) ? undefined : example,
                    target: guess ? step.target : step.kind === "hear" ? step.text : undefined,
                  },
                ]
          }
          title={
            guess
              ? correct
                ? "Đoán đúng rồi!"
                : "Chưa đúng, không sao. Đây mới là lần gặp đầu."
              : correct
                ? undefined
                : "Chưa đúng, từ này sẽ còn quay lại."
          }
          onNext={() => (guess ? onGuess(chosen) : onDone(correct ? [] : [step.wordId]))}
        >
          {step.kind === "choose" && step.translation && <p>{step.translation}</p>}
        </Feedback>
      )}
      {!guess && !canSpeakEnglish && chosen === undefined && (
        <button className="text-link learn-skip" type="button" disabled={busy} onClick={() => onDone()}>
          Bỏ qua bước nghe
        </button>
      )}
    </div>
  );
}

const TILE_DRAG_TYPE = "application/x-learn-tile";

function tileAtDrop(event: DragEvent<HTMLElement>, total: number) {
  event.preventDefault();
  const value = event.dataTransfer.getData(TILE_DRAG_TYPE);
  const index = Number(value);
  return value && Number.isInteger(index) && index >= 0 && index < total ? index : null;
}

function allowTileDrop(event: DragEvent<HTMLElement>) {
  if (event.dataTransfer.types.includes(TILE_DRAG_TYPE)) event.preventDefault();
}

function startTileDrag(event: DragEvent<HTMLElement>, index: number) {
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData(TILE_DRAG_TYPE, String(index));
}

function Tiles({
  step,
  busy,
  onDone,
  canSpeakEnglish,
  example,
}: Pick<ActivityProps, "busy" | "onDone" | "canSpeakEnglish" | "example"> & { step: Step<"tiles" | "arrange"> }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [correct, setCorrect] = useState<boolean>();
  const spelling = step.kind === "tiles";
  const answer = spelling ? step.answer : step.answer.join(" ");
  const locked = busy || correct !== undefined;
  const addTile = (index: number) =>
    setSelected((current) => (current.includes(index) ? current : [...current, index]));
  const removeTile = (index: number) => setSelected((current) => current.filter((tile) => tile !== index));
  const tileLabel = (tile: string) => (tile === " " ? "Dấu cách" : tile);

  const placeTile = (event: DragEvent<HTMLElement>, before?: number) => {
    const index = tileAtDrop(event, step.tiles.length);
    if (locked || index === null || index === before) return;
    setSelected((current) => {
      const next = current.filter((tile) => tile !== index);
      const insert = before === undefined ? next.length : next.indexOf(before);
      next.splice(insert, 0, index);
      return next;
    });
  };

  return (
    <div className="learn-activity">
      {spelling && <ListenPrompt answer={answer} busy={busy} canSpeakEnglish={canSpeakEnglish} />}
      <p className="muted">
        {spelling ? "Chọn các ký tự theo thứ tự bạn nghe." : "Bấm hoặc kéo các từ vào ô theo đúng thứ tự."}
      </p>
      <div
        className="build-selection learn-tile-selection"
        role="group"
        aria-label="Đáp án của bạn"
        onDragOver={locked ? undefined : allowTileDrop}
        onDrop={locked ? undefined : placeTile}
      >
        {selected.length === 0 && <span className="muted">{spelling ? "Ký tự đã chọn" : "Từ đã chọn"}</span>}
        {selected.map((index) => (
          <button
            type="button"
            className="button secondary learn-tile"
            key={index}
            disabled={locked}
            lang={step.tiles[index] === " " ? "vi" : "en"}
            aria-label={`Bỏ ${tileLabel(step.tiles[index])}`}
            draggable={!locked}
            onDragStart={(event) => startTileDrag(event, index)}
            onDrop={(event) => {
              event.stopPropagation();
              placeTile(event, index);
            }}
            onClick={() => removeTile(index)}
          >
            {tileLabel(step.tiles[index])}
          </button>
        ))}
      </div>
      <div className="build-tiles learn-tile-bank" role="group" aria-label={spelling ? "Các ký tự" : "Các từ"}>
        {step.tiles.map((tile, index) => {
          const used = selected.includes(index);
          return (
            <button
              type="button"
              className="button secondary learn-tile"
              key={index}
              lang={tile === " " ? "vi" : "en"}
              disabled={locked}
              aria-disabled={used}
              draggable={!locked && !used}
              onDragStart={(event) => startTileDrag(event, index)}
              onClick={() => {
                if (!used) addTile(index);
              }}
            >
              {tileLabel(tile)}
            </button>
          );
        })}
      </div>
      {correct === undefined ? (
        <div className="learn-actions">
          <button
            type="button"
            className="button primary"
            disabled={busy || selected.length !== step.tiles.length}
            onClick={() => setCorrect(selected.map((index) => step.tiles[index]).join(spelling ? "" : " ") === answer)}
          >
            Kiểm tra
          </button>
        </div>
      ) : (
        <Feedback
          busy={busy}
          correct={correct}
          answers={correct ? [] : [{ text: answer, lang: "en", example }]}
          onNext={() => onDone(correct ? [] : [step.wordId])}
        />
      )}
    </div>
  );
}

function Match({
  step,
  busy,
  examplesById,
  onDone,
}: Pick<ActivityProps, "busy" | "examplesById" | "onDone"> & { step: Step<"match"> }) {
  const [selected, setSelected] = useState<Step<"match">["items"][number]>();
  const [matched, setMatched] = useState<{ left: string; right: string }[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const meanings = shuffleForActivity(step.items, `learn-match:${step.group}:${step.items[0]?.wordId}`);
  const complete = matched.length === step.items.length;
  const leftColumn = useRef<HTMLDivElement>(null);
  const rightColumn = useRef<HTMLDivElement>(null);

  const focusFirstAvailable = (column: HTMLDivElement | null) => {
    requestAnimationFrame(() => column?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus());
  };

  return (
    <div className="learn-activity">
      <p className="muted">Chọn một từ tiếng Anh, rồi chọn nghĩa tương ứng.</p>
      <div className="match-board learn-match">
        <div className="match-column" role="group" ref={leftColumn} aria-label="Từ tiếng Anh">
          {step.items.map((item) => {
            const connected = matched.some(({ left }) => left === item.wordId);
            return (
              <button
                key={item.wordId}
                type="button"
                lang="en"
                className={`match-tile${connected ? " is-matched" : ""}`}
                aria-pressed={selected?.wordId === item.wordId}
                disabled={busy || connected}
                onClick={(event) => {
                  const next = selected?.wordId === item.wordId ? undefined : item;
                  setSelected(next);
                  setNotice("");
                  if (next && event.detail === 0) focusFirstAvailable(rightColumn.current);
                }}
              >
                {item.term}
                {connected && <Icon name="check" size={16} />}
              </button>
            );
          })}
        </div>
        <div className="match-column" role="group" ref={rightColumn} aria-label="Nghĩa tiếng Việt">
          {meanings.map((item) => {
            const connected = matched.some(({ right }) => right === item.wordId);
            return (
              <button
                key={item.wordId}
                type="button"
                className={`match-tile${connected ? " is-matched" : ""}`}
                disabled={busy || !selected || connected}
                onClick={(event) => {
                  if (!selected) return;
                  if (selected.meaning === item.meaning) {
                    setMatched([...matched, { left: selected.wordId, right: item.wordId }]);
                    setSelected(undefined);
                    setNotice(`Đã nối đúng ${matched.length + 1}/${step.items.length} cặp.`);
                    if (event.detail === 0) focusFirstAvailable(leftColumn.current);
                    return;
                  }
                  if (!missed.includes(selected.wordId)) setMissed([...missed, selected.wordId]);
                  setNotice(`Chưa đúng. Hãy chọn nghĩa khác cho “${selected.term}”.`);
                }}
              >
                {item.meaning}
                {connected && <Icon name="check" size={16} />}
              </button>
            );
          })}
        </div>
      </div>
      {complete ? (
        <Feedback
          busy={busy}
          correct={missed.length === 0}
          answers={step.items
            .filter((item) => missed.includes(item.wordId))
            .map(({ term, meaning, wordId }) => ({
              text: `${term} · ${meaning}`,
              example: examplesById?.[wordId],
              target: term,
            }))}
          onNext={() => onDone(missed)}
        />
      ) : (
        <p className="learn-notice muted" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}

function DragToSentence({
  step,
  busy,
  examplesById,
  onDone,
}: Pick<ActivityProps, "busy" | "examplesById" | "onDone"> & { step: Step<"drag"> }) {
  const answers = shuffleForActivity(step.items, `learn-drag:${step.group}:${step.items[0]?.wordId}`);
  const [selected, setSelected] = useState<number>();
  const [placed, setPlaced] = useState<Readonly<Partial<Record<string, number>>>>({});
  const [missed, setMissed] = useState<string[]>();
  const locked = busy || missed !== undefined;
  const place = (wordId: string, index: number) => {
    setPlaced((current) => ({
      ...Object.fromEntries(Object.entries(current).filter(([, value]) => value !== index)),
      [wordId]: index,
    }));
    setSelected(undefined);
  };

  return (
    <div className="learn-activity">
      <p className="muted">Kéo từ vào câu, hoặc bấm chọn từ rồi bấm vào chỗ trống.</p>
      <div className="build-tiles learn-tile-bank" role="group" aria-label="Từ để điền">
        {answers.map(({ answer, wordId }, index) => {
          const used = Object.values(placed).includes(index);
          return (
            <button
              type="button"
              className="button secondary learn-tile"
              key={wordId}
              lang="en"
              aria-pressed={selected === index}
              aria-disabled={used}
              disabled={locked}
              draggable={!locked && !used}
              onDragStart={(event) => startTileDrag(event, index)}
              onClick={() => {
                if (!used) setSelected(selected === index ? undefined : index);
              }}
            >
              {answer}
            </button>
          );
        })}
      </div>
      <div className="learn-sentences">
        {step.items.map(({ wordId, prompt, translation }, index) => {
          const blank = prompt.match(/_{2,}/);
          const start = blank?.index ?? prompt.length;
          const placement = placed[wordId];
          const text = placement === undefined ? undefined : answers[placement].answer;
          return (
            <p key={wordId} lang="en">
              {prompt.slice(0, start)}{" "}
              <button
                type="button"
                className="button secondary learn-blank"
                lang={text === undefined ? "vi" : "en"}
                disabled={locked}
                aria-disabled={selected === undefined && placement === undefined}
                aria-label={`Chỗ trống câu ${index + 1}${text ? `, ${text}` : ""}`}
                onClick={() => {
                  if (selected !== undefined) place(wordId, selected);
                  else if (placement !== undefined) setPlaced((current) => ({ ...current, [wordId]: undefined }));
                }}
                draggable={!locked && placement !== undefined}
                onDragStart={(event) => {
                  if (placement !== undefined) startTileDrag(event, placement);
                }}
                onDragOver={locked ? undefined : allowTileDrop}
                onDrop={
                  locked
                    ? undefined
                    : (event) => {
                        const tile = tileAtDrop(event, answers.length);
                        if (tile !== null) place(wordId, tile);
                      }
                }
              >
                {text ?? "Chỗ trống"}
              </button>
              {prompt.slice(start + (blank?.[0].length ?? 0))}
              {translation && (
                <span className="learn-sentence-meaning" lang="vi">
                  {translation}
                </span>
              )}
            </p>
          );
        })}
      </div>
      {missed === undefined ? (
        <div className="learn-actions">
          <button
            type="button"
            className="button primary"
            disabled={busy || step.items.some(({ wordId }) => placed[wordId] === undefined)}
            onClick={() =>
              setMissed(
                step.items
                  .filter(({ wordId, answer }) => {
                    const placement = placed[wordId];
                    return placement === undefined || answers[placement].answer !== answer;
                  })
                  .map(({ wordId }) => wordId),
              )
            }
          >
            Kiểm tra
          </button>
        </div>
      ) : (
        <Feedback
          busy={busy}
          correct={missed.length === 0}
          answers={step.items
            .filter(({ wordId }) => missed.includes(wordId))
            .map(({ answer, wordId, prompt }) => ({
              text: answer,
              lang: "en",
              example: examplesById?.[wordId] ?? prompt.replace(/_{2,}/, answer),
            }))}
          onNext={() => onDone(missed)}
        />
      )}
    </div>
  );
}

type Recognition = {
  lang: string;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};

function recognitionConstructor() {
  if (typeof window === "undefined") return undefined;
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  return typeof Constructor === "function" ? Constructor : undefined;
}

export function canRecognizeEnglish() {
  return Boolean(recognitionConstructor());
}

const subscribeRecognitionSupport = () => () => {};
const serverRecognitionSupport = () => false;

function stopRecognition(recognition: Recognition | null) {
  if (!recognition) return;
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  recognition.abort();
}

function normalizeTranscript(value: string) {
  return value
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function Speaking({
  step,
  busy,
  example,
  onDone,
}: Pick<ActivityProps, "busy" | "example" | "onDone"> & { step: Step<"speak"> }) {
  const supported = useSyncExternalStore(subscribeRecognitionSupport, canRecognizeEnglish, serverRecognitionSupport);
  const [attempts, setAttempts] = useState(0);
  const [listening, setListening] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [notice, setNotice] = useState("");
  const [correct, setCorrect] = useState<boolean>();
  const active = useRef<Recognition | null>(null);
  useEffect(() => () => stopRecognition(active.current), []);

  const start = () => {
    const Constructor = recognitionConstructor();
    const failed = () => {
      setUnavailable(true);
      setListening(false);
      setNotice("Không dùng được micrô. Bạn có thể bỏ qua bước này.");
    };
    if (active.current || attempts >= 2) return;
    if (!Constructor) {
      failed();
      return;
    }
    const attempt = attempts + 1;
    const finishAttempt = (matched: boolean) => {
      active.current = null;
      setListening(false);
      if (matched || attempt === 2) setCorrect(matched);
      else setNotice("Chưa nhận ra từ. Bạn có thể thử một lần nữa.");
    };
    try {
      const recognition = new Constructor();
      active.current = recognition;
      recognition.lang = "en-US";
      recognition.maxAlternatives = 3;
      recognition.onresult = (event) => {
        if (active.current !== recognition) return;
        const expected = normalizeTranscript(step.answer);
        finishAttempt(
          Array.from(event.results[0] ?? []).some(({ transcript }) => normalizeTranscript(transcript) === expected),
        );
      };
      recognition.onerror = (event) => {
        if (active.current !== recognition) return;
        if (event.error === "no-speech") {
          finishAttempt(false);
        } else {
          active.current = null;
          failed();
        }
      };
      recognition.onend = () => {
        if (active.current === recognition) finishAttempt(false);
      };
      setAttempts(attempt);
      setNotice("");
      setListening(true);
      recognition.start();
    } catch {
      active.current = null;
      failed();
    }
  };

  return (
    <div className="learn-activity">
      <p className="learn-prompt" lang="en">
        {step.answer}
      </p>
      {correct === undefined ? (
        <>
          {supported && !unavailable && <p className="muted">Đọc từ hoặc cụm từ trên, tối đa 2 lần.</p>}
          <div className="learn-actions">
            {supported && !unavailable && (
              <button type="button" className="button primary" disabled={busy || listening} onClick={start}>
                {listening ? "Đang nghe…" : attempts ? "Thử lại" : "Bật micrô"}
              </button>
            )}
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => {
                const recognition = active.current;
                active.current = null;
                stopRecognition(recognition);
                onDone();
              }}
            >
              Bỏ qua
            </button>
          </div>
          <p role="status" className="muted">
            {!supported ? "Trình duyệt chưa hỗ trợ nhận dạng giọng nói." : listening ? "Đang nghe…" : notice}
          </p>
        </>
      ) : (
        <Feedback
          busy={busy}
          correct={correct}
          answers={correct ? [] : [{ text: step.answer, lang: "en", example }]}
          onNext={() => onDone(correct ? [] : [step.wordId])}
        />
      )}
    </div>
  );
}
