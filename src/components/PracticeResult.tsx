import Link from "next/link";
import { useWord } from "../app/context";
import { useOpenLesson } from "../state/use-open-lesson";
import type { Word } from "../domain/types";
import { Icon, Speak } from "../shared/ui";

interface Props {
  correct: number;
  total: number;
  missed: readonly Word[];
  busy: boolean;
  error: string;
  onNext: () => void;
  onRetry: () => void;
}

/** End of a practice round: only the words that were missed, then straight on. */
export function PracticeResult({ correct, total, missed, busy, error, onNext, onRetry }: Props) {
  const inspect = useWord();
  const { lesson, goOn } = useOpenLesson();
  return (
    <div className="page practice-result">
      <header>
        <p>
          <b>{correct}</b>/{total} câu đúng
        </p>
        <h1 tabIndex={-1}>{missed.length ? `Còn ${missed.length} từ chưa thuộc` : "Thuộc hết lượt này rồi"}</h1>
        <div className="practice-result-actions">
          <button className="button primary" disabled={busy} onClick={onNext}>
            Luyện tiếp <Icon name="arrow" size={20} />
          </button>
          {missed.length > 0 && (
            <button className="button secondary" disabled={busy} onClick={onRetry}>
              Làm lại câu sai <Icon name="repeat" size={18} />
            </button>
          )}
          {lesson && (
            <button className="button secondary" disabled={busy} onClick={() => void goOn()}>
              Quay lại bài đang học
            </button>
          )}
          <Link className="text-link" href="/practice">
            Đổi từ hoặc dạng bài
          </Link>
        </div>
        {error && <p role="alert">{error}</p>}
      </header>
      {missed.length > 0 && (
        <ul aria-label="Từ chưa thuộc">
          {missed.map((word) => (
            <li key={word.id}>
              <div>
                <button lang="en" onClick={() => inspect(word)}>
                  {word.text}
                </button>
                <Speak text={word.text} />
              </div>
              <p>{word.meaning}</p>
              {word.examples[0] && <p lang="en">{word.examples[0].text}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
