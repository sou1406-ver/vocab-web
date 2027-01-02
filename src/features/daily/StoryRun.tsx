"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Feedback } from "../../components/LearnFlowActivity";
import { GuessHints, useGuessHints } from "../../components/GuessHints";
import { WordPicture } from "../../components/WordPicture";
import { LetterSlotsInput } from "../../components/LetterSlotsInput";
import { projectRevealed, remainingSlots } from "../../components/letter-slots-edit";
import { bookById, type Book } from "../../data/catalog";
import { reviewTranslation } from "../../data/review-sentences";
import { storyChoices, storyFor, storyQuestion, storyReview, type Story, type StoryWord } from "../../data/stories";
import { dayKey, normalizeAnswer } from "../../domain/learning";
import { studyWords } from "../../domain/lexicon";
import { posLabel } from "../../domain/pos";
import { isStoryDay, storyDays } from "../../domain/story";
import type { Question, Word } from "../../domain/types";
import { ExampleText, Icon, ProgressBar, Speak } from "../../shared/ui";
import { useApp } from "../../state/provider";
import "../../components/learn-flow-activity.css";
import "./daily.css";
import "./story.css";

const stages = ["Đọc và đoán", "Điền lại đoạn", "Ôn từ cũ"];
const vietnamese = (day: string) => `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;
const same = (input: string, answer: string) => normalizeAnswer(input) === normalizeAnswer(answer);

export function StoryWordCard({ word }: { word: Word }) {
  const example = word.examples[0];
  return (
    <div className="story-word">
      <WordPicture id={word.id} size={56} />
      <p>
        <strong lang="en">{word.text}</strong>
        <Speak text={word.text} />
        <span className="muted">
          {posLabel(word.pos)} <span lang="en">{word.ipa}</span>
        </span>
      </p>
      <p>
        <mark className="story-meaning">{word.meaning}</mark>
      </p>
      {example && (
        <p lang="en">
          <ExampleText target={word.text} text={example.text} />
        </p>
      )}
      {example?.translation && <p className="muted">{example.translation}</p>}
    </div>
  );
}

function Passage({ story, current }: { story: Story; current?: StoryWord }) {
  return (
    <p className="story-text" lang="en">
      {story.parts.map((part, index) =>
        typeof part === "string" ? (
          part
        ) : (
          <mark key={index} className={part === current ? "story-current" : "story-target"}>
            {part.form}
          </mark>
        ),
      )}
    </p>
  );
}

function Guess({ story, target, book, onNext }: { story: Story; target: StoryWord; book: Book; onNext: () => void }) {
  const [choices] = useState(() => storyChoices(target.word, book, story.title));
  const [chosen, setChosen] = useState<string>();
  const { meaning } = target.word;
  const hints = useGuessHints(target.word, choices, meaning);
  return (
    <div className="learn-activity">
      <Passage story={story} current={target} />
      <div className="answer-options">
        {choices.map((choice, index) => {
          const state = chosen === undefined ? "" : choice === meaning ? "correct" : choice === chosen ? "wrong" : "";
          return (
            <button
              key={choice}
              type="button"
              className={`answer-option${state ? ` ${state}-option` : hints.removed.includes(choice) ? " eliminated-option" : ""}`}
              disabled={chosen !== undefined || hints.removed.includes(choice)}
              onClick={() => setChosen(choice)}
            >
              <span aria-hidden="true">{index + 1}</span>
              {choice}
              {state && <Icon name={state === "correct" ? "check" : "close"} size={18} />}
            </button>
          );
        })}
      </div>
      {chosen === undefined && <GuessHints hints={hints} busy={false} onSkip={() => setChosen("")} />}
      {chosen !== undefined && (
        <Feedback
          correct={chosen === meaning || !chosen}
          title={
            !chosen
              ? "Nghĩa của từ này"
              : chosen === meaning
                ? "Đoán đúng rồi!"
                : "Chưa đúng, không sao. Đây mới là lần gặp đầu."
          }
          busy={false}
          onNext={onNext}
        >
          <p>{target.why}</p>
          <StoryWordCard word={target.word} />
        </Feedback>
      )}
    </div>
  );
}

function Fill({
  story,
  busy,
  onCheck,
  onNext,
}: {
  story: Story;
  busy: boolean;
  onCheck: (inputs: string[]) => Promise<boolean>;
  onNext: (missed: StoryWord[]) => void;
}) {
  const [inputs, setInputs] = useState(() => story.words.map(({ form }) => form[0]));
  const [checked, setChecked] = useState(false);
  const [notice, setNotice] = useState("");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  const missed = story.words.filter(({ form }, index) => !same(inputs[index], form));
  return (
    <form
      className="learn-activity"
      onSubmit={async (event) => {
        event.preventDefault();
        if (checked || busy) return;
        if (story.words.some(({ form }, index) => remainingSlots(inputs[index], form, [0]))) {
          setNotice("Còn ô trống. Từ nào chưa nhớ thì cứ gõ thử.");
          return;
        }
        setNotice("");
        if (await onCheck(inputs)) setChecked(true);
      }}
    >
      <p className="story-text has-blanks" lang="en">
        {story.parts.map((part, at) => {
          if (typeof part === "string") return part;
          const index = story.words.indexOf(part);
          if (checked)
            return (
              <mark key={at} className={missed.includes(part) ? "story-missed" : "story-current"}>
                {part.form}
              </mark>
            );
          return (
            <span key={at} className="story-blank">
              <label className="sr-only" htmlFor={`story-blank-${index}`}>
                Chỗ trống {index + 1}
              </label>
              <LetterSlotsInput
                id={`story-blank-${index}`}
                inputRef={index ? undefined : first}
                inline
                answer={part.form}
                revealed={[0]}
                value={inputs[index]}
                disabled={busy}
                onChange={(value) => setInputs((all) => all.map((old, other) => (other === index ? value : old)))}
              />
            </span>
          );
        })}
      </p>
      <p className="muted">{story.translation}</p>
      {notice && <p role="alert">{notice}</p>}
      {!checked && (
        <div className="learn-actions">
          <button className="button primary" disabled={busy}>
            Kiểm tra
          </button>
        </div>
      )}
      {checked && (
        <Feedback
          correct={!missed.length}
          title={missed.length ? "Xem lại từ tô đỏ trong đoạn rồi đi tiếp." : "Đúng cả ba!"}
          busy={busy}
          onNext={() => onNext(missed)}
        >
          {missed.map(({ word }) => (
            <StoryWordCard key={word.id} word={word} />
          ))}
        </Feedback>
      )}
    </form>
  );
}

function Typed({
  question,
  word,
  busy,
  onCheck,
  onNext,
}: {
  question: Question;
  word: Word;
  busy: boolean;
  onCheck: (input: string, revealed: number[]) => Promise<boolean>;
  onNext: () => void;
}) {
  const answer = question.answer as string;
  const [input, setInput] = useState("");
  const [revealed, setRevealed] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [notice, setNotice] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  const value = projectRevealed(input, answer, revealed);
  const [before, after = ""] = question.prompt.split(/_{3,}/);
  const sentence = question.kind === "cloze";
  const full = question.prompt.replace(/_{3,}/, answer);
  const translation = reviewTranslation(full) ?? word.examples.find(({ text }) => text === full)?.translation;
  const nextLetter = Array.from(answer).findIndex((char, index) => /\p{L}/u.test(char) && !revealed.includes(index));
  const blank = (
    <LetterSlotsInput
      id="story-typed"
      inputRef={field}
      inline
      answer={answer}
      revealed={revealed}
      value={value}
      disabled={busy || checked}
      onChange={setInput}
    />
  );
  return (
    <form
      className="learn-activity"
      onSubmit={async (event) => {
        event.preventDefault();
        if (checked || busy) return;
        const left = remainingSlots(value, answer, revealed);
        if (left) return setNotice(`Còn ${left} ô trống.`);
        setNotice("");
        if (await onCheck(value, revealed)) setChecked(true);
      }}
    >
      <label className="sr-only" htmlFor="story-typed">
        Từ còn thiếu
      </label>
      <p className="story-text has-blanks" lang="en">
        {sentence && before}
        {checked ? <mark className={same(value, answer) ? "story-current" : "story-missed"}>{answer}</mark> : blank}
        {sentence && after}
      </p>
      <p className="muted">{(sentence && translation) || `Nghĩa cần điền: ${word.meaning}`}</p>
      {notice && <p role="alert">{notice}</p>}
      {checked ? (
        <Feedback
          correct={same(value, answer)}
          title={same(value, answer) ? undefined : `Chưa đúng. Bạn gõ: ${value}`}
          busy={busy}
          onNext={onNext}
        >
          {!same(value, answer) && <StoryWordCard word={word} />}
        </Feedback>
      ) : (
        <div className="learn-actions">
          <button className="button primary" disabled={busy}>
            Kiểm tra
          </button>
          {revealed.length + 1 < Array.from(answer).filter((char) => /\p{L}/u.test(char)).length && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setInput(value);
                setRevealed([...revealed, nextLetter]);
                field.current?.focus({ preventScroll: true });
              }}
            >
              Gợi ý: mở một chữ
            </button>
          )}
        </div>
      )}
    </form>
  );
}

export function StoryRun({ day }: { day: string }) {
  const { data, clock, answerStory, busy, error } = useApp();
  const book = bookById("toeic-600")!;
  const today = dayKey(clock, data.settings.timezone);
  const [again] = useState(() => storyDays(data.events).has(day));
  const [stage, setStage] = useState(0);
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState<Question[]>([]);
  const [missed, setMissed] = useState<ReadonlySet<string>>(() => new Set());
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (stage === 3) top.current?.focus();
  }, [stage, index]);
  if (!isStoryDay(day, today))
    return (
      <div className="page daily-page">
        <header className="daily-heading">
          <h1 tabIndex={-1}>Ngày này chưa có thử thách</h1>
          <Link className="button primary" href="/daily">
            Mở lịch thử thách
          </Link>
        </header>
      </div>
    );
  const story = storyFor(day);
  const target = story.words[index];
  const question = review[index];
  const total = [story.words.length, 1, review.length];
  const wordOf = (id: string) => studyWords(book.catalog.words).find((word) => word.id === id)!;
  let heading = "";
  let body: ReactNode;
  if (stage === 0) {
    heading = "Từ được tô vàng nghĩa là gì?";
    body = (
      <Guess
        key={target.word.id}
        story={story}
        target={target}
        book={book}
        onNext={() => (index + 1 < story.words.length ? setIndex(index + 1) : (setIndex(0), setStage(1)))}
      />
    );
  } else if (stage === 1) {
    heading = "Điền lại ba từ vừa gặp";
    body = (
      <Fill
        story={story}
        busy={busy}
        onCheck={(inputs) =>
          answerStory(
            day,
            story.words.map((word, at) => ({ question: storyQuestion(story, word), input: inputs[at] })),
          )
        }
        onNext={(wrong) => {
          setMissed(new Set(wrong.map(({ word }) => word.id)));
          const list = [...storyReview(story, book, data), ...wrong.map((word) => storyQuestion(story, word))];
          setReview(list);
          setStage(list.length ? 2 : 3);
        }}
      />
    );
  } else if (stage === 2) {
    const word = wordOf(question.wordId);
    heading = missed.has(word.id) ? "Gõ lại từ vừa sai" : "Gõ từ đã học vào câu";
    body = (
      <Typed
        key={index}
        question={question}
        word={word}
        busy={busy}
        onCheck={async (input, revealed) => {
          if (!same(input, question.answer as string)) setMissed(new Set([...missed, word.id]));
          return answerStory(day, [{ question, input, revealed }]);
        }}
        onNext={() => (index + 1 < review.length ? setIndex(index + 1) : setStage(3))}
      />
    );
  }
  return (
    <div className="page daily-page story-page">
      <header className="story-top">
        <Link className="back-link" href="/daily">
          ← Lịch thử thách
        </Link>
        <span>
          {day === today ? "Hôm nay" : `Làm bù ngày ${vietnamese(day)}`}: {story.title}
        </span>
      </header>
      {stage < 3 && (
        <>
          <ProgressBar
            label="Tiến độ thử thách"
            value={(100 * (stage + index / Math.max(1, total[stage]))) / stages.length}
          />
          <ol className="story-stages">
            {stages.map((name, at) => (
              <li key={name} aria-current={at === stage ? "step" : undefined}>
                {name}
              </li>
            ))}
          </ol>
        </>
      )}
      {stage < 3 ? (
        <section className="panel story-panel">
          <h1 tabIndex={-1}>{heading}</h1>
          {body}
        </section>
      ) : (
        <>
          <section className="panel story-done">
            <h1 ref={top} tabIndex={-1}>
              {day === today ? "Xong thử thách hôm nay" : `Đã làm bù ngày ${vietnamese(day)}`}
            </h1>
            <p>
              {again
                ? "Đoạn này bạn đã làm trước đó, lần này tính là ôn."
                : "Ba từ đã vào sổ từ, từ mới sẽ gặp lại vào ngày mai."}
              {missed.size > 0 && (
                <>
                  {" "}
                  Từ cần để ý: <strong lang="en">{[...missed].map((id) => wordOf(id).text).join(", ")}</strong>.
                </>
              )}
            </p>
            <div className="daily-actions">
              <Link className="button primary" href="/daily">
                Xem lịch
              </Link>
              <Link className="button secondary" href="/">
                Về Hôm nay
              </Link>
            </div>
          </section>
          <div className="story-words">
            {story.words.map(({ word }) => (
              <StoryWordCard key={word.id} word={word} />
            ))}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
    </div>
  );
}
