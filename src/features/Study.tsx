"use client";

import { countsForSchedule } from "../domain/schedule";
import { explainChoice } from "../data/explain-choice";
import { posLabel } from "../domain/pos";
import { comesBack, PRACTICE_ROUTE, questionKey } from "../domain/practice-repeat";
import { audioText, isListeningKind, isTilesKind, isTypedKind } from "../domain/question-kinds";
import { SceneArt } from "../components/SceneArt";
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { bookById, bookByVersion, bookOfWord, wordsForSession } from "../data/catalog";
import { coreWords, roots } from "../data/roots";
import { senseOutcome } from "../domain/sense-check";
import { useApp, useAppStore, useSandbox } from "../state/provider";
import { Empty, ExampleText, Icon, ProgressBar, WordContent, Pos, Speak } from "../shared/ui";
import { useWord } from "../app/context";
import type { Word } from "../domain/types";
import { LetterSlotsInput } from "../components/LetterSlotsInput";
import { projectRevealed, remainingSlots, slotSelection } from "../components/letter-slots-edit";
import { normalizeAnswer, questionAnswerText } from "../domain/learning";
import { eliminatedOptions, hintLetterPositions, studyHintOffers, type StudyHintOffer } from "../domain/study-hints";
import { StudyHintCues, StudyHintButton } from "../components/StudyHints";
import { usePracticeRound } from "./practice-round";
import "./practice.css";
import "./study-focus.css";
import { shuffleSeeded } from "../domain/random";
import { BuildAnswer } from "../components/BuildAnswer";
import { singleWordMatch } from "../domain/word-match";
import { MatchBoard } from "../components/MatchBoard";
import { makeMatchQuestions } from "../data/match";
import { PracticeResult } from "../components/PracticeResult";
import { SessionTrack } from "../components/SessionTrack";
import { ListenPrompt } from "../components/ListenPrompt";
import { useEnglishVoices } from "../lib/use-english-voices";
import StatusMark from "../components/react-bits/StatusMark";
import { GuestStudyNotice } from "../components/GuestStudyNotice";
import { CHOICE_KINDS, studyShortcut } from "../domain/study-shortcuts";
import { getEnglishVoices, speak, getSpeechSettings } from "../lib/speech";
import { skillLabels, skillOf } from "../domain/skills";
import { countLearnedWords } from "../domain/cultivation";
import { studySummary } from "../domain/study-progress";
import { selectStudyRootFeedback } from "../domain/study-root-feedback";
import { StudyBreakthrough, StudyCultivation } from "../components/StudyCultivation";
import { ContextExercise, ContextPrelude } from "../components/ContextExercise";
import { isContextQuestion, scoredAnswer } from "../domain/context";
import { clipFor } from "../data/clips";
import { part5Note } from "../data/part5";
import { writingQuestions } from "../data/passages";
import { reviewTranslation } from "../data/review-sentences";
import { LearnFlowActivity } from "../components/LearnFlowActivity";
import { lessonPilotFor } from "../data/lesson-pilot";
import { withLessonWord } from "../domain/lesson-pilot";

const learnStages = ["Đoán và gặp từ", "Flashcard", "Gõ lại"];
const isCatalogWord = (id: string) => Boolean(bookOfWord(id));

function KnownWord({ busy, onKnown }: { busy: boolean; onKnown: () => void }) {
  return (
    <button
      type="button"
      className="text-button"
      title="Từ này chỉ còn một câu gõ lại ở cuối lượt."
      disabled={busy}
      onClick={onKnown}
    >
      Đã biết từ này, bỏ qua
    </button>
  );
}

function LearnFlowCard({
  word,
  guess,
  busy,
  audio,
  onContinue,
  onKnown,
}: {
  word: Word;
  guess?: string;
  busy: boolean;
  audio: boolean;
  onContinue: () => void;
  onKnown: () => void;
}) {
  const next = useRef<HTMLButtonElement>(null);
  const spoken = useRef(false);
  useEffect(() => {
    next.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (audio && !spoken.current) {
      spoken.current = true;
      if (getSpeechSettings().auto) speak(word.text);
    }
  }, [audio, word.text]);
  return (
    <>
      {guess && (
        <p className="field-hint">
          Bạn đoán: {guess} · Nghĩa đúng: <strong>{word.meaning}</strong>
        </p>
      )}
      <WordContent word={word} study showOtherSenses />
      <div className="study-card-actions">
        <button ref={next} className="button primary" disabled={busy} onClick={onContinue}>
          Tiếp tục <Icon name="arrow" size={18} />
        </button>
        <KnownWord busy={busy} onKnown={onKnown} />
      </div>
    </>
  );
}

export default function Study() {
  return (
    <GuestStudyNotice>
      <StudySession />
    </GuestStudyNotice>
  );
}

export function StudySession() {
  const {
    data,
    busy,
    error,
    advance,
    answer,
    finish,
    start,
    startExercises,
    saveHint,
    breakthrough,
    dismissBreakthrough,
    advanceLearnActivity,
  } = useApp();
  const store = useAppStore();
  const practiceRound = usePracticeRound();
  const voices = useEnglishVoices();
  const router = useRouter();
  const sandbox = useSandbox();
  // The admin sandbox renders this screen in place; a follow-up session stays there instead of opening /study.
  const openStudy = () => {
    if (!sandbox) router.push("/study");
  };
  const inspect = useWord();
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const choiceRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const session = data.session;
  const flow = session?.phase === "learn" ? session.learnFlow : undefined;
  const activity = flow?.steps[flow.index];
  const revealed = session?.revealed ?? [];
  const eliminated = eliminatedOptions(session);
  const currentKind = session?.questions[session.index]?.kind;
  const listeningAvailable = voices.length > 0 && isListeningKind(currentKind);
  useEffect(() => {
    if (listeningAvailable && session?.phase === "question")
      (inputRef.current ?? choiceRef.current)?.focus({ preventScroll: true });
  }, [listeningAvailable, session?.id, session?.index, session?.phase]);
  useEffect(() => {
    setInput("");
    setInputError("");
    if (session?.phase === "learn" || session?.phase === "question") window.scrollTo(0, 0);
    if (session?.phase === "question") (inputRef.current ?? choiceRef.current)?.focus({ preventScroll: true });
    else nextRef.current?.focus({ preventScroll: true });
    if (session?.phase === "feedback") feedbackRef.current?.scrollIntoView({ block: "nearest" });
  }, [session?.id, session?.index, session?.phase]);
  useEffect(() => {
    if (activity) window.scrollTo(0, 0);
  }, [activity]);
  // Keyboard shortcuts: 1–4 / A–D choose, Enter moves on, R replays listening audio. Typing and open dialogs are left alone.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (breakthrough !== null) return;
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (document.querySelector("[role='dialog']")) return;
      if (event.key === "Escape" && !sandbox) {
        event.preventDefault();
        router.push(store.getState().data.session?.returnTo === PRACTICE_ROUTE ? PRACTICE_ROUTE : "/");
        return;
      }
      if (activity || target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key.toLowerCase() === "h" && session?.phase === "question") {
        event.preventDefault();
        document.querySelector<HTMLButtonElement>(".study-page .study-hint-trigger")?.click();
        return;
      }
      const current = session?.questions[session.index];
      if (!session || !current || busy) return;
      const listening = isListeningKind(current.kind);
      const options = CHOICE_KINDS.includes(current.kind) && "options" in current ? (current.options ?? []) : [];
      const action = studyShortcut(event.key, { phase: session.phase, choices: options.length, listening });
      if (!action) return;
      // A focused button already turns Enter into a click; acting here too would skip a question.
      if (action.type === "next" && target?.closest("button, a")) return;
      event.preventDefault();
      if (action.type === "next") void advance();
      else if (action.type === "replay") {
        const word = wordsForSession(session, data.settings, data.customWords).find(
          (item) => item.id === current.wordId,
        );
        if (voices.length) speak(audioText(current, word));
      } else if ((!listening || voices.length) && !eliminatedOptions(session).includes(options[action.index])) {
        void answer(options[action.index]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    session,
    activity,
    busy,
    voices.length,
    advance,
    answer,
    breakthrough,
    router,
    store,
    sandbox,
    data.customWords,
    data.settings,
  ]);
  if (!session)
    return (
      <div className="page">
        <Empty as="h1" title="Bắt đầu một lượt học nhỏ">
          <p>Chọn bài hoặc mở Hôm nay để tìm lượt học phù hợp.</p>
          <Link className="button primary" href="/">
            Về Hôm nay <Icon name="arrow" />
          </Link>
        </Empty>
      </div>
    );
  if (breakthrough !== null)
    return (
      <StudyBreakthrough
        threshold={breakthrough}
        seed={data.settings.avatarSeed ?? (data.settings.name.trim() || "Vocab guest")}
        onContinue={dismissBreakthrough}
      />
    );
  const pilotRoute = session.returnTo?.match(/^\/books\/toeic-600\/lessons\/(1|2)$/);
  const pilotWords = pilotRoute ? lessonPilotFor(bookById("toeic-600")!, Number(pilotRoute[1]))?.words : undefined;
  const all = wordsForSession(session, data.settings, data.customWords).map((word) =>
    pilotWords?.status === "reviewed"
      ? withLessonWord(
          word,
          pilotWords.items.find(({ wordId }) => wordId === (word.groupWordId ?? word.id)),
        )
      : word,
  );
  const learnedCount = countLearnedWords(data.progress, isCatalogWord);
  const versionAvailable = Boolean(bookByVersion(session.contentVersion));
  if (activity && flow && versionAvailable && (!session.contextPrelude || session.contextPrelude.read)) {
    const word = "wordId" in activity ? all.find(({ id }) => id === activity.wordId) : undefined;
    // A saved step keeps its own sentence, so the film is shown only while both still say the same line.
    const guessClip = activity.kind === "guess" ? clipFor(word) : undefined;
    const clip = activity.kind === "guess" && guessClip?.line.en === activity.prompt ? guessClip : undefined;
    const stage = ["guess", "card", "choose", "hear", "listen"].includes(activity.kind) ? 0 : 1;
    const headings = {
      guess: "Đoán nghĩa trong câu",
      card: "Làm quen với từ này",
      choose: "Chọn từ hợp với câu",
      hear: "Nghe rồi chọn nghĩa",
      flash: "Lật thẻ, tự nhớ nghĩa trước",
      listen: "Nghe và chọn từ",
      match: "Nối từ với nghĩa",
      tiles: "Ghép chữ",
      drag: "Điền từ vào câu",
      arrange: "Sắp xếp câu",
      speak: "Luyện phát âm",
    };
    const groups = (flow.steps.at(-1)?.group ?? 0) + 1;
    return (
      <div className="page study-page" key={flow.index}>
        <div className="study-top">
          <Link className="back-link" href="/" aria-keyshortcuts="Escape">
            ← Tạm dừng
          </Link>
          <span>{session.title}</span>
          {groups > 1 && (
            <span>
              Nhóm {activity.group + 1}/{groups}
            </span>
          )}
        </div>
        <ProgressBar
          label="Tiến độ lượt học"
          value={(100 * flow.index) / (flow.steps.length + session.questions.length)}
        />
        <div className="study-heading learn-flow-heading">
          <p className="muted">
            {learnStages
              .map((item, index) =>
                index === stage ? (
                  <strong key={item} aria-current="step">
                    {item}
                  </strong>
                ) : (
                  <span key={item}>{item}</span>
                ),
              )
              .reduce<React.ReactNode[]>((parts, item, index) => (index ? [...parts, " · ", item] : [item]), [])}
          </p>
          <h1>{clip ? "Xem đoạn phim, đoán nghĩa" : headings[activity.kind]}</h1>
        </div>
        <section className="study-card study-step" aria-label="Nội dung lượt học">
          {activity.kind === "card" && word ? (
            <LearnFlowCard
              word={word}
              guess={flow.guess}
              busy={busy}
              audio={voices.length > 0}
              onContinue={() => void advanceLearnActivity()}
              onKnown={() => void advanceLearnActivity([], undefined, true)}
            />
          ) : activity.kind !== "card" ? (
            <LearnFlowActivity
              step={activity}
              busy={busy}
              onDone={(missed) => void advanceLearnActivity(missed)}
              onGuess={(guess) => void advanceLearnActivity([], guess)}
              canSpeakEnglish={voices.length > 0}
              example={word?.examples[0]?.text}
              clip={clip}
              words={all}
              examplesById={
                "items" in activity
                  ? Object.fromEntries(
                      activity.items.flatMap(({ wordId }) => {
                        const example = all.find(({ id }) => id === wordId)?.examples[0]?.text;
                        return example ? [[wordId, example]] : [];
                      }),
                    )
                  : undefined
              }
            />
          ) : (
            <button className="button primary" disabled={busy} onClick={() => void advanceLearnActivity()}>
              Tiếp tục
            </button>
          )}
        </section>
        <div className="study-card-actions">
          {activity.kind === "guess" && (
            <KnownWord busy={busy} onKnown={() => void advanceLearnActivity([], undefined, true)} />
          )}
          <button className="text-button" disabled={busy} onClick={() => void finish()}>
            Kết thúc tại đây
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    );
  }
  const events = data.events.filter((e) => e.sessionId === session.id && scoredAnswer(e));
  const correct = events.filter((e) => e.correct).length;
  if (session.phase === "complete") {
    const summary = studySummary(data, all, isCatalogWord, session.finishedAt ?? Date.now());
    const groups = [...new Set(session.questions.flatMap((q) => q.senseCheck?.wordId ?? []))].map((id) => ({
      id,
      result: senseOutcome(session, data.events, id),
      word: all.find((w) => w.id === id),
    }));
    const isMatch = session.questions[0].kind === "match";
    const answered = new Set(events.map(({ wordId }) => wordId));
    const learnedWords = session.mode === "learn" ? all.filter(({ id }) => answered.has(id)).slice(0, 5) : [];
    const learnedBook = bookOfWord(learnedWords[0]?.id);
    const writing = learnedBook ? writingQuestions(learnedBook, learnedWords) : [];
    const wrongWords = [
      ...new Set(
        events
          .filter(
            (e) =>
              !e.contextEvidence &&
              !e.correct &&
              (!e.senseCheck || senseOutcome(session, data.events, e.senseCheck.wordId) !== "passed"),
          )
          .map((e) => e.senseCheck?.wordId ?? e.wordId),
      ),
    ]
      .map((id) => all.find((w) => w.id === id))
      .filter((w): w is Word => Boolean(w));
    const retry = async () => {
      if (isMatch) {
        const wordId = session.questions[0].wordId;
        const book = bookOfWord(wordId);
        const word = book?.catalog.words.find((w) => w.id === wordId);
        const topic = book?.catalog.lessons.find((lesson) => lesson.id === word?.lesson)?.topicId;
        if (
          book &&
          topic &&
          (await startExercises((id) => makeMatchQuestions(book.catalog, topic, data.progress, id), session.title))
        )
          openStudy();
        return;
      }
      const questions =
        session.mode === "practice"
          ? [
              ...new Map(
                session.questions
                  .filter((_, index) => events.some((e) => !e.correct && e.id === `${session.id}:${index}`))
                  .map((q) => [questionKey(q), q]),
              ).values(),
            ]
          : [];
      if (questions.length) {
        if (
          await startExercises(
            (id) =>
              questions.map((q) =>
                q.kind === "meaning" ||
                q.kind === "word-choice" ||
                q.kind === "synonym-choice" ||
                q.kind === "synonym-context" ||
                q.kind === "listen-choice" ||
                q.kind === "listen-meaning"
                  ? { ...q, options: shuffleSeeded(q.options, `${id}:${q.wordId}:${q.kind}`) }
                  : q.kind === "build" || q.kind === "arrange"
                    ? { ...q, tiles: shuffleSeeded(q.tiles, `${id}:${q.sourceId ?? q.wordId}:tiles`) }
                    : q,
              ),
            "Luyện lại câu vừa sai",
            session.returnTo,
          )
        )
          openStudy();
        return;
      }
      if (await start(wrongWords, "practice", "Luyện lại từ vừa sai", session.returnTo)) openStudy();
    };
    if (session.returnTo === PRACTICE_ROUTE && !isMatch)
      return (
        <PracticeResult
          correct={correct}
          total={events.length}
          missed={wrongWords}
          busy={busy || practiceRound.loading}
          error={practiceRound.error}
          onNext={() => void practiceRound.begin()}
          onRetry={() => void retry()}
        />
      );
    return (
      <div className="page result-page">
        <StudyCultivation count={learnedCount} />
        <SceneArt scene="review-done" />
        <h1 tabIndex={-1}>Một lượt học, thêm vững vàng</h1>
        {groups.length > 0 && !session.learnFlow && (
          <ul className="sense-results" aria-label="Kết quả theo từ">
            {groups.map((group) => (
              <li key={group.id}>
                <strong lang="en">{group.word?.text}</strong>
                <span>
                  {group.result === "unintroduced" && session.mode === "review"
                    ? "Đã nhớ nghĩa vừa ôn"
                    : group.result === "passed"
                      ? "Đã qua các nghĩa cần học"
                      : group.result === "unintroduced"
                        ? "Còn nghĩa chưa học"
                        : group.result === "pending"
                          ? "Chưa kiểm tra đủ"
                          : "Chưa thuộc"}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="page-subtitle">{session.title}</p>
        <div className="result-score">
          <b>
            {correct}
            <span>/{events.length}</span>
          </b>
          <p>{isMatch ? "cặp đúng từ lần đầu" : "câu tự trả lời đúng"}</p>
        </div>
        <div className="result-notes">
          <span>
            <Icon name="check" size={18} /> Đã lưu kết quả trên máy
          </span>
          <span>
            <Icon name="repeat" size={18} />
            {session.mode === "practice"
              ? events.some(countsForSchedule)
                ? "Từ sai lùi một mốc ôn, từ đến hạn trả lời đúng thì lên một mốc"
                : "Dạng này chỉ để luyện, lịch ôn giữ nguyên"
              : "Lịch ôn đã được cập nhật cho từ đủ điều kiện"}
          </span>
        </div>
        <dl className="study-summary-stats" aria-label="Tiến bộ trong lượt">
          <div>
            <dt>Từ mới đã học</dt>
            <dd>{summary.newLearned ?? "Chưa có dữ liệu đầu lượt"}</dd>
          </div>
          <div>
            <dt>Mới nhớ ổn định</dt>
            <dd>{summary.newStable ?? "Chưa có dữ liệu đầu lượt"}</dd>
          </div>
          <div>
            <dt>Tới cảnh giới kế tiếp</dt>
            <dd>{summary.remaining} từ</dd>
          </div>
          <div>
            <dt>Chuỗi ngày học</dt>
            <dd>{summary.streak} ngày</dd>
          </div>
        </dl>
        {wrongWords.length > 0 && (
          <section className="panel missed-panel">
            <h2>{wrongWords.length} từ cần thêm một lần gặp</h2>
            <div className="missed-list">
              {wrongWords.map((word) => (
                <button key={word.id} onClick={() => inspect(word)}>
                  <b lang="en">{word.text}</b>
                  <span>{word.meaning}</span>
                  <Icon name="arrow" size={17} />
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="result-actions">
          {(wrongWords.length > 0 || isMatch) && (
            <button className="button primary" onClick={() => void retry()} disabled={busy}>
              {isMatch ? "Nối bảng mới" : "Luyện lại từ vừa sai"} <Icon name="repeat" size={18} />
            </button>
          )}
          {writing.length > 0 && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={async () => {
                if (await startExercises(writing, "Đặt câu với từ vừa học", session.returnTo)) openStudy();
              }}
            >
              Đặt câu với từ vừa học
            </button>
          )}
          <Link className={`button ${wrongWords.length || isMatch ? "secondary" : "primary"}`} href="/">
            Hoàn tất <Icon name="check" size={18} />
          </Link>
          <Link className="text-link" href="/lessons">
            Chọn bài khác <Icon name="arrow" size={16} />
          </Link>
        </div>
        {session.returnTo && (
          <Link className="reading-return" href={session.returnTo} scroll={false}>
            {session.returnTo === "/practice"
              ? "Đổi từ hoặc dạng bài"
              : session.returnTo.startsWith("/books/")
                ? "Quay lại bài học"
                : "Quay lại bài đang đọc"}
          </Link>
        )}
        <p className="quiet-note">Đây là kết quả của lượt học, không phải bài kiểm tra qua bài.</p>
      </div>
    );
  }
  if (!versionAvailable)
    return (
      <div className="page">
        <Empty as="h1" title="Nội dung bài học đã cập nhật">
          <p>Kết quả đã trả lời vẫn được giữ. Kết thúc lượt cũ rồi bắt đầu lượt mới để học nội dung hiện tại.</p>
          <button className="button primary" onClick={() => void finish()}>
            Giữ kết quả và kết thúc lượt
          </button>
        </Empty>
      </div>
    );
  const question = session.questions[session.index];
  if (session.contextPrelude && !session.contextPrelude.read)
    return <ContextPrelude context={session.contextPrelude} words={all} />;
  if (isContextQuestion(question))
    return <ContextExercise key={`${session.id}:${session.index}`} question={question} />;
  if (question.kind === "match") return <MatchBoard key={`${session.id}:${session.index}`} session={session} />;
  const word = all.find((w) => w.id === question.wordId);
  if (!word)
    return (
      <div className="page">
        <Empty as="h1" title="Không tìm thấy từ của lượt này">
          <p>Kết quả đã trả lời vẫn được giữ.</p>
          <button className="button primary" onClick={() => void finish()}>
            Kết thúc lượt
          </button>
        </Empty>
      </div>
    );
  const feedback = session.feedback;
  const synonymMatch =
    question.kind === "synonym-context" ? singleWordMatch(question.prompt, question.target ?? word.text) : null;
  const listening = isListeningKind(question.kind);
  // Reviews schedule recognition and recall separately, so say which one this question trains.
  const reviewSkill = session.mode === "review" && session.phase !== "learn" ? skillOf(question.kind) : null;
  const cannotHear = listening && !voices.length;
  const typed = isTypedKind(question.kind);
  const vietnameseOptions = question.kind === "meaning" || question.kind === "listen-meaning";
  const answerText = questionAnswerText(question);
  const wordBook = bookOfWord(word.id);
  const choiceNote =
    feedback && !feedback.correct && !feedback.assisted && wordBook
      ? explainChoice(question, feedback.input, word, wordBook.catalog)
      : null;
  const note = part5Note(question);
  const authored = "translation" in question ? question.translation : note?.vi;
  // The blank alone can fit several words of the lesson, so the meaning narrows it to one.
  const clozeCue =
    question.kind === "cloze"
      ? { label: "Nghĩa cần điền", text: word.meaning }
      : question.kind === "cloze-choice" && wordBook?.id === "mat-goc"
        ? {
            label: "Nghĩa cả câu",
            text: word.examples.find(
              ({ text }) =>
                normalizeAnswer(text) === normalizeAnswer(question.prompt.replace(/_{3,}/g, () => question.answer)),
            )?.translation,
          }
        : undefined;
  const cloze = question.kind === "cloze" || question.kind === "cloze-choice";
  const [promptWord, ...contextLines] = question.kind === "meaning" ? question.prompt.split("\n") : [question.prompt];
  const meaningContext = contextLines.join("\n").trim();
  const repeatedClozeBlank = question.kind === "cloze" && (question.prompt.match(/_{3,}/g)?.length ?? 0) > 1;
  const answeredWithHelp = feedback?.assisted && normalizeAnswer(feedback.input) === normalizeAnswer(answerText);
  const feedbackSentence =
    cloze || question.kind === "word-form-choice" || question.kind === "word-form" || question.kind === "listen-cloze"
      ? (question.kind === "word-form" ? question.prompt.replace(/\s+\([^()]*\)\s*$/, "") : question.prompt).replace(
          /_{3,}/g,
          () => answerText,
        )
      : question.kind === "synonym-context"
        ? question.prompt
        : meaningContext || word.examples[0]?.text || "";
  const feedbackTranslation =
    authored ??
    reviewTranslation(feedbackSentence) ??
    word.examples.find(({ text }) => normalizeAnswer(text) === normalizeAnswer(feedbackSentence))?.translation;
  const typedValue = projectRevealed(input, answerText, revealed);
  // A typed sentence question is answered right in its blank; the blank has one place per letter.
  const sentenceParts = typed ? promptWord.split(/_{3,}/) : [];
  const inBlank = sentenceParts.length > 1;
  const shownValue = session.phase === "feedback" ? (feedback?.input ?? "") : typedValue;
  const slots = (
    <LetterSlotsInput
      key={`${session.id}:${session.index}`}
      inputRef={inputRef}
      id="typed-answer"
      form={inBlank ? "typed-form" : undefined}
      inline={inBlank}
      answer={answerText}
      revealed={revealed}
      value={shownValue}
      disabled={busy || session.phase === "feedback" || cannotHear}
      onChange={(value) => {
        setInput(value);
        setInputError("");
      }}
    />
  );
  const nextHint = cannotHear ? undefined : studyHintOffers(session, word, all, voices.length > 0)[0];
  const rootFeedback = selectStudyRootFeedback(session, events, {
    roots,
    coreWords,
    bookOfWord,
    wordById: (id) => all.find((item) => item.id === id),
  });
  const firstAvailableOption = question.options?.find((option) => !eliminated.includes(option));
  const chooseHint = async (offer: StudyHintOffer) => {
    if (offer.hint.kind === "pronunciation" && !getEnglishVoices().length) return;
    const caret = inputRef.current?.selectionStart ?? 0;
    const index = Array.from(typedValue.slice(0, caret)).length;
    const saved = await saveHint(session.id, session.index, offer);
    if (!saved || store.getState().data.session !== saved) return;
    if (offer.hint.kind === "pronunciation") speak(answerText);
    const indices = saved.revealed ?? [];
    if (offer.hint.kind === "eliminate" || hintLetterPositions(offer.hint).length) {
      requestAnimationFrame(() => {
        const current = store.getState().data.session;
        if (current?.id !== saved.id || current.index !== saved.index || current.phase !== "question") return;
        if (offer.hint.kind === "eliminate") {
          choiceRef.current?.focus({ preventScroll: true });
          return;
        }
        const node = inputRef.current;
        if (!node) return;
        const value = projectRevealed(input, answerText, indices);
        const range = slotSelection(value, index, answerText, indices);
        node.focus({ preventScroll: true });
        node.setSelectionRange(range.start, range.end);
      });
    }
  };
  return (
    <div className="page study-page">
      <div className="study-top">
        <Link
          className="back-link"
          href={session.returnTo === PRACTICE_ROUTE ? PRACTICE_ROUTE : "/"}
          aria-keyshortcuts="Escape"
        >
          ← Tạm dừng
        </Link>
        <span>
          <Icon name="book" size={16} />
          {session.title}
        </span>
        <span className="study-counter">
          {session.index + 1} / {session.questions.length}
        </span>
      </div>
      <SessionTrack session={session} events={events} />
      <div className="study-heading">
        <p className="study-mode">
          {session.learnFlow
            ? learnStages[2]
            : session.mode === "learn"
              ? "Học từ mới"
              : session.mode === "review"
                ? "Ôn tập"
                : "Luyện thêm"}
          {reviewSkill && (
            <span
              className="skill-tag"
              data-skill={reviewSkill}
              title={
                reviewSkill === "recognition"
                  ? "Câu này ôn kỹ năng nhận ra từ (chọn đáp án)."
                  : "Câu này ôn kỹ năng tự nhớ ra từ (gõ đáp án)."
              }
            >
              {skillLabels[reviewSkill]}
            </span>
          )}
        </p>
        <h1 tabIndex={-1}>
          {session.phase === "learn"
            ? question.senseCheck?.role === "repair"
              ? "Học lại nghĩa này"
              : "Làm quen với từ này"
            : question.kind === "arrange"
              ? "Xếp thành câu đúng"
              : question.kind === "listen-meaning"
                ? "Nghe và chọn nghĩa"
                : question.kind === "listen-cloze"
                  ? "Nghe câu và điền từ còn thiếu"
                  : question.kind === "word-form" && question.note
                    ? "Chia động từ trong ngoặc"
                    : question.kind === "listen-choice"
                      ? "Nghe và chọn từ"
                      : question.kind === "listen-type"
                        ? "Nghe và gõ từ"
                        : question.kind === "synonym-choice"
                          ? question.direction === "antonym"
                            ? "Chọn từ trái nghĩa"
                            : "Từ nào cùng nghĩa với cụm này?"
                          : question.kind === "synonym-context"
                            ? "Từ nào gần nghĩa nhất với từ gạch chân?"
                            : question.kind === "build"
                              ? "Ghép gốc và phụ tố"
                              : question.kind === "meaning"
                                ? "Chọn nghĩa phù hợp"
                                : question.kind === "word-choice"
                                  ? "Chọn từ phù hợp"
                                  : question.kind === "word-form-choice"
                                    ? "Chọn dạng từ phù hợp"
                                    : question.kind === "word-form"
                                      ? "Gõ dạng từ phù hợp"
                                      : question.kind === "cloze" || question.kind === "cloze-choice"
                                        ? "Điền từ còn thiếu"
                                        : "Bạn nhớ từ nào?"}
        </h1>
      </div>
      <section
        className="study-card study-step"
        key={`${session.id}:${session.index}:${session.phase === "learn" ? "learn" : "question"}`}
        aria-label="Nội dung lượt học"
      >
        {session.phase === "learn" ? (
          <>
            <WordContent word={word} study />
            <div className="study-card-actions">
              <span className="muted">Đọc ví dụ, nghe và thử ghi nhớ.</span>
              <button ref={nextRef} className="button primary" disabled={busy} onClick={() => void advance()}>
                Đã xem, thử nhớ lại <Icon name="arrow" size={18} />
              </button>
            </div>
          </>
        ) : (
          <>
            <div
              className={`question-prompt ${question.kind === "cloze" || question.kind === "cloze-choice" || question.kind === "word-form-choice" || question.kind === "word-form" || question.kind === "synonym-context" || question.kind === "listen-cloze" || question.kind === "arrange" ? "sentence-prompt" : ""}`}
            >
              {repeatedClozeBlank && <span className="small-label">Điền cùng một từ vào các chỗ trống</span>}
              {/* The heading already says "Nghe và gõ từ"; only the sentence kind has something to read here. */}
              <p
                className={listening && question.kind !== "listen-cloze" ? "sr-only" : undefined}
                lang={
                  question.kind === "recall" ||
                  question.kind === "word-choice" ||
                  question.kind === "build" ||
                  question.kind === "arrange" ||
                  (listening && question.kind !== "listen-cloze")
                    ? "vi"
                    : "en"
                }
              >
                {synonymMatch ? (
                  <>
                    {question.prompt.slice(0, synonymMatch.start)}
                    <u className="synonym-target">{question.prompt.slice(synonymMatch.start, synonymMatch.end)}</u>
                    {question.prompt.slice(synonymMatch.end)}
                  </>
                ) : question.kind === "synonym-choice" ? (
                  question.prompt.replace(/^TRÁI NGHĨA:\s*/, "")
                ) : inBlank ? (
                  sentenceParts.map((part, index) => (
                    <Fragment key={index}>
                      {index === 1 && slots}
                      {index > 1 && (
                        <span className="repeated-blank" aria-hidden="true">
                          {shownValue.trim() || "…"}
                        </span>
                      )}
                      {part}
                    </Fragment>
                  ))
                ) : (
                  promptWord
                )}
              </p>
              {synonymMatch && (
                <span className="sr-only">
                  Từ được gạch chân: {question.prompt.slice(synonymMatch.start, synonymMatch.end)}.
                </span>
              )}
              {question.kind !== "cloze-choice" &&
                question.kind !== "word-form-choice" &&
                question.kind !== "word-form" &&
                question.kind !== "build" &&
                question.kind !== "arrange" &&
                !listening && <Pos pos={word.pos} />}
              {clozeCue?.text && (
                <p className="cloze-cue" lang="vi">
                  <span>{clozeCue.label}:</span> {clozeCue.text}
                </p>
              )}
              {meaningContext && (
                <p className="question-context" lang="en">
                  <ExampleText target={promptWord} text={meaningContext} />
                </p>
              )}
            </div>
            <StudyHintCues
              hints={session.hints ?? []}
              replayPronunciation={session.phase === "question" && voices.length ? () => speak(answerText) : undefined}
            />
            {listening && (
              <ListenPrompt
                key={`${session.id}:${session.index}`}
                text={audioText(question, word)}
                available={voices.length > 0}
                active={session.phase === "question"}
              />
            )}
            {question.kind === "build" || question.kind === "arrange" ? (
              <BuildAnswer
                key={`${session.id}:${session.index}`}
                question={question}
                feedback={feedback}
                busy={busy}
                firstTileRef={choiceRef}
                onAnswer={(parts) => void answer(parts)}
              />
            ) : question.kind === "meaning" ||
              question.kind === "cloze-choice" ||
              question.kind === "word-form-choice" ||
              question.kind === "synonym-choice" ||
              question.kind === "synonym-context" ||
              question.kind === "word-choice" ||
              question.kind === "listen-choice" ||
              question.kind === "listen-meaning" ? (
              <div className="answer-options">
                {question.options.map((option, i) => (
                  <button
                    ref={option === firstAvailableOption ? choiceRef : undefined}
                    key={option}
                    lang={vietnameseOptions ? "vi" : "en"}
                    className={`answer-option${feedback && option === question.answer ? " correct-option" : ""}${feedback && !feedback.correct && option === feedback.input && option !== question.answer ? " wrong-option" : ""}${eliminated.includes(option) ? " eliminated-option" : ""}`}
                    aria-keyshortcuts={
                      eliminated.includes(option) ? undefined : `${i + 1} ${String.fromCharCode(65 + i)}`
                    }
                    disabled={busy || session.phase === "feedback" || cannotHear || eliminated.includes(option)}
                    onClick={() => void answer(option)}
                  >
                    <span>{String.fromCharCode(65 + i)}</span>
                    {eliminated.includes(option) ? "Đã loại" : option}
                    {feedback && option === question.answer && <Icon name="check" size={18} />}
                    {feedback && !feedback.correct && option === feedback.input && option !== question.answer && (
                      <Icon name="close" size={18} />
                    )}
                  </button>
                ))}
                {session.phase === "question" && (
                  <p className="shortcut-hint" aria-hidden="true">
                    Phím tắt: <kbd>1</kbd>–<kbd>{question.options.length}</kbd> hoặc <kbd>A</kbd>–
                    <kbd>{String.fromCharCode(64 + question.options.length)}</kbd> để chọn
                    {listening && (
                      <>
                        {" "}
                        · <kbd>R</kbd> nghe lại
                      </>
                    )}
                  </p>
                )}
              </div>
            ) : (
              <form
                className={`typing-answer${inBlank ? " is-in-blank" : ""}`}
                id="typed-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (busy || cannotHear || session.phase !== "question") return;
                  const remaining = remainingSlots(typedValue, answerText, revealed);
                  if (remaining) {
                    setInputError(`Còn ${remaining} ô trống`);
                    return;
                  }
                  setInputError("");
                  void answer(typedValue);
                }}
              >
                <label htmlFor="typed-answer" className={inBlank ? "sr-only" : undefined}>
                  Đáp án của bạn
                </label>
                <div>
                  {!inBlank && slots}
                  {session.phase === "question" && (
                    <button className="button primary" disabled={busy || cannotHear} type="submit">
                      Kiểm tra <Icon name="arrow" size={17} />
                    </button>
                  )}
                </div>
                {inputError && <p role="alert">{inputError}</p>}
              </form>
            )}
            {session.phase === "feedback" && feedback ? (
              <div
                ref={feedbackRef}
                className={`answer-feedback ${feedback.correct ? "is-correct" : answeredWithHelp ? "is-assisted" : "needs-practice"}`}
                role="status"
              >
                <div className="feedback-title">
                  <StatusMark
                    status={feedback.correct ? "done" : answeredWithHelp ? "pending" : "failed"}
                    size={22}
                    decorative
                  />
                  <b>
                    {feedback.correct
                      ? "Chính xác. Bạn nhớ rồi!"
                      : feedback.assisted
                        ? "Gặp lại thêm một lần nhé."
                        : "Chưa đúng, cùng xem lại nhé."}
                  </b>
                </div>
                {answeredWithHelp && <p>Đáp án khớp. Vì có dùng hỗ trợ, câu này chưa được tính là tự nhớ.</p>}
                <p>
                  Đáp án: <strong lang={vietnameseOptions ? "vi" : "en"}>{answerText}</strong>
                  <Speak text={vietnameseOptions ? word.text : answerText} />
                </p>
                {!isTilesKind(question.kind) && feedbackSentence && (
                  <p className="feedback-example" lang="en">
                    <ExampleText target={vietnameseOptions ? word.text : answerText} text={feedbackSentence} />
                  </p>
                )}
                {!isTilesKind(question.kind) && feedbackTranslation && <p className="muted">{feedbackTranslation}</p>}
                {note?.why && <p>{note.why}</p>}
                {choiceNote && (
                  <p className="choice-note">
                    <strong lang="en">{choiceNote.text}</strong> là {posLabel(choiceNote.pos)}: {choiceNote.meaning}
                    {choiceNote.needs && `. Chỗ này cần ${posLabel(choiceNote.needs)}`}.
                  </p>
                )}
                {(question.kind === "synonym-choice" || (!feedback.correct && session.returnTo === PRACTICE_ROUTE)) && (
                  <div className="missed-word">
                    <p>
                      <strong lang="en">{word.text}</strong> <Pos pos={word.pos} />
                      {word.ipa && <span lang="en">{word.ipa}</span>}
                      <Speak text={word.text} />
                    </p>
                    <p>{word.meaning}</p>
                    {!feedbackSentence && word.examples[0] && (
                      <p className="feedback-example" lang="en">
                        <ExampleText target={word.text} text={word.examples[0].text} />
                      </p>
                    )}
                  </div>
                )}
                {question.kind === "word-form" && question.note && <p className="verb-note">{question.note}</p>}
                {rootFeedback && (
                  <p className="study-root-feedback">
                    {rootFeedback.label && (
                      <>
                        <strong lang="en">{rootFeedback.label}</strong> ·{" "}
                      </>
                    )}
                    {rootFeedback.parts?.length ? (
                      <>
                        <strong lang="en">{rootFeedback.parts.join(" + ")}</strong> ={" "}
                      </>
                    ) : (
                      <strong>Nghĩa lõi · </strong>
                    )}
                    {rootFeedback.explanation}
                  </p>
                )}
                {!feedback.correct && comesBack(session) && <p className="muted">Câu này sẽ quay lại ở cuối lượt.</p>}
                <button
                  className="button primary"
                  ref={nextRef}
                  disabled={busy}
                  aria-keyshortcuts="Enter"
                  onClick={() => void advance()}
                >
                  {session.index + 1 === session.questions.length ? "Xem kết quả" : "Từ tiếp theo"}
                  <Icon name="arrow" size={18} />
                </button>
                <span className="shortcut-hint" aria-hidden="true">
                  hoặc nhấn <kbd>Enter</kbd>
                </span>
                {rootFeedback && data.settings.deepRoots && (
                  <Link className="text-link study-root-link" href={rootFeedback.href}>
                    Xem gốc
                  </Link>
                )}
              </div>
            ) : (
              <div className="question-help">
                <StudyHintButton
                  next={nextHint}
                  busy={busy}
                  helped={Boolean(session.peeked)}
                  onUse={(offer) => void chooseHint(offer)}
                />
                <button className="text-link" disabled={busy} onClick={() => void answer("", true)}>
                  Chưa nhớ, xem đáp án
                </button>
                {/* The word page shows the meaning, which is the very thing these two kinds ask. */}
                {!listening && question.kind !== "meaning" && question.kind !== "word-choice" && (
                  <button className="text-link" disabled={busy} onClick={() => inspect(word)}>
                    <Icon name="help" size={16} /> Xem lại từ
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>
      <div className="study-bottom">
        <span>
          <Icon name="check" size={15} /> Tiến độ được lưu sau mỗi câu
        </span>
        <button className="text-link" disabled={busy} onClick={() => void finish()}>
          Kết thúc tại đây
        </button>
      </div>
    </div>
  );
}
