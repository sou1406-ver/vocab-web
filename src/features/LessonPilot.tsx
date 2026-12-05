"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { bookById, type Book } from "../data/catalog";
import { lessonPilotFor } from "../data/lesson-pilot";
import { firstLearnSense } from "../domain/learn-flow";
import { normalizeAnswer } from "../domain/learning";
import {
  lessonLabels,
  lessonQuestionGroups,
  lessonStages,
  recordLessonEvidence,
  withLessonWord,
  type LessonPilot,
  type LessonQuestion,
  type LessonStage,
} from "../domain/lesson-pilot";
import { scoreLessonAnswers } from "../../scripts/lib/lesson-content.mjs";
import { familyForms } from "../../scripts/lib/word-forms.mjs";
import { shuffleSeeded } from "../domain/random";
import { singleWordMatch } from "../domain/word-match";
import { speakLessonSequence } from "../lib/speech";
import { useEnglishVoices } from "../lib/use-english-voices";
import { Chip, ExampleText, Icon, ProgressBar, Speak } from "../shared/ui";
import { useApp } from "../state/provider";
import Lessons from "./Lessons";
import "./lesson-pilot.css";

type Result = { correct: number; total: number; wrongWordIds: string[] };
type Progress = Partial<Record<LessonStage, Result>>;

function readProgress(key: string): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "{}");
    return Object.fromEntries(
      lessonStages.flatMap((stage) => {
        const score = raw?.[stage];
        return Number.isSafeInteger(score?.correct) &&
          Number.isSafeInteger(score?.total) &&
          score.correct >= 0 &&
          score.correct <= score.total &&
          score.total <= 60 &&
          Array.isArray(score.wrongWordIds) &&
          score.wrongWordIds.every((id: unknown) => typeof id === "string")
          ? [[stage, score]]
          : [];
      }),
    );
  } catch {
    return {};
  }
}

export default function LessonPilotPage({ bookId, lesson }: { bookId: string; lesson: number }) {
  const { profileKey } = useApp();
  const book = bookById(bookId)!;
  const pilot = lessonPilotFor(book, lesson);
  const [legacy, setLegacy] = useState(false);
  if (!pilot || !lessonStages.some((stage) => pilot[stage].status === "reviewed"))
    return <Lessons bookId={book.id} lessonId={String(lesson)} />;
  if (legacy)
    return (
      <>
        <div className="page pilot-fallback">
          <button className="button secondary" onClick={() => setLegacy(false)}>
            Về 5 chặng
          </button>
        </div>
        <Lessons bookId={book.id} lessonId={String(lesson)} />
      </>
    );
  return (
    <Pilot
      key={`${profileKey}:${book.id}:${lesson}`}
      book={book}
      pilot={pilot}
      profile={profileKey}
      onFallback={() => setLegacy(true)}
    />
  );
}

function Pilot({
  book,
  pilot,
  profile,
  onFallback,
}: {
  book: Book;
  pilot: LessonPilot;
  profile: string;
  onFallback: () => void;
}) {
  const { data, change, start, startGroupedLearn, busy, error } = useApp();
  const router = useRouter();
  const bookWords = book.catalog.words.filter((word) => word.lesson === pilot.lesson);
  const byId = new Map(bookWords.map((word) => [word.id, word]));
  const reviewed = lessonStages.filter((section) => pilot[section].status === "reviewed");
  const returnTo = `/books/${book.id}/lessons/${pilot.lesson}`;
  const key = `vocab:lesson-pilot:v1:${profile}:${book.id}:${pilot.lesson}`;
  const [progress, setProgress] = useState(() => readProgress(key));
  const [hideMeaning, setHideMeaning] = useState(false);
  const [translations, setTranslations] = useState<ReadonlySet<string>>(() => new Set());
  const quickTitle = `Words to Learn · Bài ${pilot.lesson}`;
  const recent =
    data.session?.returnTo === returnTo ? data.history.find((summary) => summary.id === data.session?.id) : undefined;
  const learnResult =
    recent?.title === quickTitle && recent.finished
      ? {
          total: recent.total,
          correct: recent.correct,
          wrongWordIds: data.events
            .filter((event) => event.sessionId === recent.id && !event.correct)
            .map((event) => event.senseCheck?.wordId ?? event.wordId),
        }
      : undefined;
  const results = { ...progress, ...(learnResult ? { words: learnResult } : {}) };
  const [done, setDone] = useState(() => reviewed.every((section) => Boolean(results[section])));
  const [selectedStage, setStage] = useState<LessonStage>(
    () => reviewed.find((section) => !results[section]) ?? reviewed[0],
  );
  const stage = reviewed.includes(selectedStage) ? selectedStage : reviewed[0];
  const next = reviewed[reviewed.indexOf(stage) + 1];
  const catalogLesson = book.catalog.lessons.find(({ id }) => pilot.lesson === id);
  const missing = reviewed.length !== lessonStages.length;
  const wordCount = bookWords.length;
  const learnedCount = bookWords.filter((word) => data.progress[firstLearnSense(word).id]?.tested).length;
  const currentStage = lessonStages.indexOf(done ? (reviewed.at(-1) ?? stage) : stage) + 1;
  const storeResult = (section: LessonStage, result: Result) => {
    const updated = { ...results, [section]: result };
    setProgress(updated);
    try {
      localStorage.setItem(key, JSON.stringify(updated));
    } catch {
      /* Keep the current score in memory. */
    }
  };
  const select = (section: LessonStage) => {
    if (learnResult && !progress.words) storeResult("words", learnResult);
    setStage(section);
    setDone(false);
  };
  const goOn = () => (next ? select(next) : setDone(true));
  const quickLearn = async () => {
    if (data.session && data.session.phase !== "complete") return router.push("/study");
    const words = pilot.words.items.flatMap((item) => {
      const word = byId.get(item.wordId);
      return word ? [withLessonWord(firstLearnSense(word), item)] : [];
    });
    const fresh = words.filter((word) => !data.progress[word.id]?.tested);
    const opened = fresh.length
      ? await startGroupedLearn(fresh, quickTitle, returnTo)
      : await start(words, "practice", quickTitle, returnTo);
    if (opened) router.push("/study");
  };
  const wrong = [...new Set(reviewed.flatMap((section) => results[section]?.wrongWordIds ?? []))];
  const retry = async () => {
    if (data.session && data.session.phase !== "complete") return router.push("/study");
    const words = wrong.flatMap((id) => byId.get(id) ?? []);
    if (words.length && (await start(words, "practice", "Ôn từ sai trong bài", returnTo))) router.push("/study");
  };
  return (
    <div className="page lesson-pilot">
      <Link className="back-link" href="/lessons">
        ← Tất cả bài học
      </Link>
      <header className="pilot-header">
        <span className="muted">Bài {String(pilot.lesson).padStart(2, "0")}</span>
        <h1 lang="en">{catalogLesson?.title}</h1>
        <ProgressBar value={wordCount ? (learnedCount / wordCount) * 100 : 0} label="Tiến độ từ vựng" />
        <p className="pilot-progress-copy muted">
          {learnedCount}/{wordCount} từ đã học · Chặng {currentStage}/{lessonStages.length}
        </p>
      </header>
      <nav aria-label="Các chặng bài học" className="pilot-navigation">
        {lessonStages.map((section) => (
          <button
            className="button secondary"
            key={section}
            type="button"
            aria-current={!done && section === stage ? "step" : undefined}
            onClick={() => (reviewed.includes(section) ? select(section) : onFallback())}
          >
            <span lang="en">{lessonLabels[section]}</span>
            {results[section] && reviewed.includes(section) ? (
              <span className="pilot-stage-complete">
                <Icon name="check" size={16} />
                <span className="sr-only">Xong</span>
              </span>
            ) : !reviewed.includes(section) ? (
              <Chip>Bài hiện tại</Chip>
            ) : null}
          </button>
        ))}
      </nav>
      {missing && (
        <button className="text-link" type="button" onClick={onFallback}>
          Xem bài học hiện tại
        </button>
      )}
      {done ? (
        <section className="pilot-panel">
          <h2>Kết quả bài học</h2>
          <dl className="pilot-scores">
            {reviewed.map((section) => (
              <div key={section}>
                <dt lang="en">{lessonLabels[section]}</dt>
                <dd>{results[section] ? `${results[section].correct}/${results[section].total}` : "Chưa làm"}</dd>
              </div>
            ))}
          </dl>
          {wrong.length > 0 && (
            <>
              <p>
                Từ cần ôn{" "}
                <span lang="en">
                  {wrong
                    .map((id) => byId.get(id)?.text)
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </p>
              <button className="button primary" type="button" disabled={busy} onClick={() => void retry()}>
                Ôn từ sai
              </button>
            </>
          )}
        </section>
      ) : stage === "words" ? (
        <section className="pilot-panel" aria-label={lessonLabels.words}>
          <div className="pilot-words-toolbar">
            <div>
              <h2 lang="en">{lessonLabels.words}</h2>
              <p className="muted">
                {wordCount} từ · {learnedCount}/{wordCount} đã luyện
              </p>
            </div>
            <div className="pilot-actions">
              <button className="button primary" type="button" disabled={busy} onClick={() => void quickLearn()}>
                Luyện {wordCount} từ
              </button>
              <button
                type="button"
                className="button secondary"
                aria-pressed={hideMeaning}
                onClick={() => setHideMeaning(!hideMeaning)}
              >
                Che nghĩa
              </button>
            </div>
          </div>
          <ul className="pilot-word-list">
            {pilot.words.items.map((item) => {
              const word = byId.get(item.wordId);
              if (!word) return null;
              const showTranslations = translations.has(item.wordId);
              const targetForms = [...familyForms({ text: word.text, pos: item.pos, family: [] })] as string[];
              return (
                <li key={item.wordId}>
                  <div className="pilot-word-heading">
                    <h3 lang="en">{word.text}</h3>
                    <Chip>{item.pos}</Chip>
                    <span className="muted" lang="en">
                      {word.ipa}
                    </span>
                    <Speak text={word.text} />
                  </div>
                  {!hideMeaning && (
                    <p className="pilot-word-definition">
                      <span lang="en">{item.definitionEn}</span> <small className="muted">({item.glossVi})</small>
                    </p>
                  )}
                  <ol type="a" id={`pilot-examples-${item.wordId}`}>
                    {item.examples.map(({ en, vi }, index) => (
                      <li key={en}>
                        <span className="pilot-example-label muted" aria-hidden="true">
                          {String.fromCharCode(97 + index)}.
                        </span>
                        <div>
                          <p lang="en">
                            <ExampleText
                              text={en}
                              target={targetForms.find((form) => singleWordMatch(en, form)) ?? word.text}
                            />
                          </p>
                          {showTranslations && <p className="muted">{vi}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                  <button
                    className="pilot-translate text-link"
                    type="button"
                    aria-label={`Dịch ví dụ của ${word.text}`}
                    aria-controls={`pilot-examples-${item.wordId}`}
                    aria-pressed={showTranslations}
                    onClick={() =>
                      setTranslations((current) => {
                        const next = new Set(current);
                        if (next.has(item.wordId)) next.delete(item.wordId);
                        else next.add(item.wordId);
                        return next;
                      })
                    }
                  >
                    Dịch
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="pilot-actions">
            <button className="button primary" type="button" disabled={busy} onClick={() => void quickLearn()}>
              Luyện từ trong bài
            </button>
            {results.words && (
              <>
                <p role="status">
                  Đúng {results.words.correct}/{results.words.total}
                </p>
                <button className="button secondary" type="button" onClick={goOn}>
                  {next ? "Chặng tiếp theo" : "Xem kết quả"}
                </button>
              </>
            )}
          </div>
        </section>
      ) : (
        <LessonStagePanel
          key={stage}
          pilot={pilot}
          stage={stage}
          previous={results[stage]}
          busy={busy}
          next={Boolean(next)}
          onNext={goOn}
          onSubmit={async (questions, answers, attemptId) => {
            const result = scoreLessonAnswers(questions, answers);
            if (
              await change((snapshot) =>
                recordLessonEvidence(snapshot, book.catalog, stage, questions, answers, attemptId),
              )
            ) {
              storeResult(stage, result);
              return result;
            }
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function LessonStagePanel({
  pilot,
  stage,
  previous,
  busy,
  next,
  onNext,
  onSubmit,
}: {
  pilot: LessonPilot;
  stage: Exclude<LessonStage, "words">;
  previous?: Result;
  busy: boolean;
  next: boolean;
  onNext: () => void;
  onSubmit: (questions: LessonQuestion[], answers: string[], id: string) => Promise<Result | undefined>;
}) {
  const questions = lessonQuestionGroups(pilot, stage);
  const [id] = useState(() => `lesson-${pilot.lesson}-${stage}-${crypto.randomUUID()}`);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<Result>();
  const [picked, setPicked] = useState("");
  const [focusedBlank, setFocusedBlank] = useState<number>();
  const bank = shuffleSeeded(pilot.context.wordBank, id);
  const place = (index: number, value: string) =>
    setAnswers((current) => {
      const updated = [...current];
      if (stage === "context") {
        const existing = updated.indexOf(value);
        if (existing !== -1) updated[existing] = "";
      }
      updated[index] = value;
      return updated;
    });
  const choices = (list: LessonQuestion[], offset: number, audioOnly = false) =>
    list.map((question, index) => {
      const position = offset + index;
      const connectsToBlank = stage === "reading" && offset === 0;
      return (
        <fieldset
          className="pilot-question"
          key={position}
          disabled={Boolean(result) || busy}
          onFocusCapture={connectsToBlank ? () => setFocusedBlank(position) : undefined}
          onBlurCapture={
            connectsToBlank
              ? (event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setFocusedBlank(undefined);
                }
              : undefined
          }
        >
          <legend lang="en">
            {position + 1}. {question.prompt}
          </legend>
          {question.options.map((option, optionIndex) => (
            <label key={option} lang="en">
              <input
                type="radio"
                name={`${id}-${position}`}
                checked={answers[position] === option}
                onChange={() => place(position, option)}
              />
              {audioOnly && !result ? String.fromCharCode(65 + optionIndex) : option}
            </label>
          ))}
          {result && normalizeAnswer(answers[position] ?? "") !== normalizeAnswer(question.answer) && (
            <p className="muted">
              Đáp án <strong lang="en">{question.answer}</strong>
            </p>
          )}
        </fieldset>
      );
    });
  const submit = async () => {
    if (busy || result) return;
    const saved = await onSubmit(questions, answers, id);
    if (saved) setResult(saved);
  };
  return (
    <section className="pilot-panel">
      <h2 lang="en">{lessonLabels[stage]}</h2>
      {stage === "context" && (
        <>
          <h3 lang="en">{pilot.context.title}</h3>
          <div className="pilot-context-body">
            {!result && (
              <div className="pilot-bank" aria-label="Word bank">
                {bank.map(({ form }) => (
                  <button
                    className="button secondary"
                    type="button"
                    key={form}
                    lang="en"
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData("text/plain", form)}
                    aria-pressed={picked === form}
                    onClick={() => setPicked(picked === form ? "" : form)}
                  >
                    {form}
                  </button>
                ))}
              </div>
            )}
            <p className="pilot-passage" lang="en">
              {pilot.context.passage.split(/(\{\{\d+\}\})/g).map((text, index) => {
                const marker = text.match(/^\{\{(\d+)\}\}$/);
                if (!marker) return text;
                const position = Number(marker[1]) - 1;
                return result ? (
                  <mark className="ui-example-target" key={index}>
                    {questions[position].answer}
                  </mark>
                ) : (
                  <button
                    className="pilot-blank"
                    type="button"
                    key={index}
                    data-filled={Boolean(answers[position]) || undefined}
                    aria-label={`Chỗ trống ${position + 1}${answers[position] ? `, ${answers[position]}` : ""}`}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const form = event.dataTransfer.getData("text/plain");
                      if (bank.some((item) => item.form === form)) place(position, form);
                    }}
                    onClick={() => {
                      if (picked || answers[position]) place(position, picked);
                      setPicked("");
                    }}
                  >
                    {answers[position] || <sup aria-hidden="true">{marker[1]}</sup>}
                  </button>
                );
              })}
            </p>
          </div>
          {result && (
            <details>
              <summary>Dịch đoạn</summary>
              <p>{pilot.context.vi}</p>
            </details>
          )}
        </>
      )}
      {stage === "families" && (
        <>
          {pilot.families.items.map(({ wordId, forms }) => (
            <table key={wordId} className="pilot-families">
              <caption className="sr-only">Họ từ {forms[0].form}</caption>
              <thead>
                <tr>
                  <th scope="col">Loại từ</th>
                  <th scope="col">Dạng từ</th>
                  <th scope="col">Ví dụ</th>
                </tr>
              </thead>
              <tbody>
                {forms.map(({ pos, form, sentenceEn, sentenceVi }) => (
                  <tr key={form}>
                    <td>{pos}</td>
                    <th scope="row" lang="en">
                      {form}
                    </th>
                    <td>
                      <p lang="en">
                        <ExampleText text={sentenceEn} target={form} />
                      </p>
                      <details>
                        <summary>Bản dịch</summary>
                        <p>{sentenceVi}</p>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
          <h3 lang="en">Part 5 · Incomplete Sentences</h3>
          {choices(pilot.families.part5, 0)}
        </>
      )}
      {stage === "listening" && (
        <>
          <p className="muted">Part 1 · Chờ bổ sung ảnh</p>
          <h3 lang="en">Part 2 · Question–Response</h3>
          {pilot.listening.part2.map((question, index) => (
            <div key={question.prompt}>
              <LessonAudio
                label={`Nghe câu ${index + 1}`}
                lines={[{ text: question.prompt }, ...question.options.map((text) => ({ text }))]}
                reveal={Boolean(result)}
              />
              {choices([{ ...question, prompt: result ? question.prompt : "Choose the best response." }], index, true)}
            </div>
          ))}
          <h3 lang="en">Part 3 · Conversation</h3>
          <LessonAudio label="Nghe hội thoại" lines={pilot.listening.part3.dialogue} reveal={Boolean(result)} />
          {choices(pilot.listening.part3.questions, 2)}
          <h3 lang="en">Part 4 · Talk</h3>
          <LessonAudio label="Nghe bài nói" lines={[{ text: pilot.listening.part4.talk }]} reveal={Boolean(result)} />
          {choices(pilot.listening.part4.questions, 5)}
        </>
      )}
      {stage === "reading" && (
        <>
          <h3 lang="en">Part 6 · Text Completion</h3>
          <div className="pilot-reading">
            <div className="pilot-reading-document" role="region" aria-label="Tài liệu Part 6" tabIndex={0}>
              <p className="pilot-document" lang="en">
                {pilot.reading.part6.passage.split(/(\{\{\d+\}\})/g).map((text, index) => {
                  const marker = text.match(/^\{\{(\d+)\}\}$/);
                  if (!marker) return text;
                  const position = Number(marker[1]) - 1;
                  return (
                    <span
                      className="pilot-reading-blank"
                      data-current={!result && focusedBlank === position ? true : undefined}
                      key={index}
                    >
                      {result ? pilot.reading.part6.blanks[position].answer : `[${marker[1]}]`}
                    </span>
                  );
                })}
              </p>
            </div>
            <div>{choices(pilot.reading.part6.blanks, 0)}</div>
          </div>
          <h3 lang="en">Part 7 · Reading Comprehension</h3>
          <div className="pilot-reading">
            <div className="pilot-reading-document" lang="en" role="region" aria-label="Tài liệu Part 7" tabIndex={0}>
              <h4>{pilot.reading.part7.title}</h4>
              <p className="pilot-document">{pilot.reading.part7.document}</p>
            </div>
            <div>{choices(pilot.reading.part7.questions, 3)}</div>
          </div>
        </>
      )}
      <div className="pilot-actions">
        {result || previous ? (
          <p role="status">
            Đúng {(result ?? previous)!.correct}/{(result ?? previous)!.total}
          </p>
        ) : null}
        {!result && (
          <button
            type="button"
            className="button primary"
            disabled={busy || !questions.every((_, index) => answers[index])}
            onClick={() => void submit()}
          >
            Nộp chặng
          </button>
        )}
        {(result || previous) && (
          <button type="button" className="button secondary" onClick={onNext}>
            {next ? "Chặng tiếp theo" : "Xem kết quả"}
          </button>
        )}
      </div>
    </section>
  );
}

function LessonAudio({
  label,
  lines,
  reveal,
}: {
  label: string;
  lines: { speaker?: "A" | "B"; text: string }[];
  reveal: boolean;
}) {
  const voices = useEnglishVoices();
  const [rate, setRate] = useState<0.9 | 1>(1);
  return (
    <div className="pilot-audio">
      <button
        type="button"
        className="button secondary"
        disabled={!voices.length}
        onClick={() => speakLessonSequence(lines, rate)}
      >
        {label}
      </button>
      <label>
        Tốc độ{" "}
        <select value={rate} onChange={(event) => setRate(event.target.value === "0.9" ? 0.9 : 1)}>
          <option value="1">1.0×</option>
          <option value="0.9">0.9×</option>
        </select>
      </label>
      {!voices.length && <p className="muted">Thiết bị chưa có giọng tiếng Anh.</p>}
      {reveal && (
        <details>
          <summary>Transcript</summary>
          <div lang="en">
            {lines.map(({ speaker, text }, index) => (
              <p key={index}>
                {speaker ? `${speaker} · ` : ""}
                {text}
              </p>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
