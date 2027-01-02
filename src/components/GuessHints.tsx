import { useState } from "react";
import type { Word } from "../domain/types";
import { Icon } from "../shared/ui";
import { hasPicture, WordPicture } from "./WordPicture";
import "./guess-hints.css";

type Hint = "picture" | "definition" | "eliminate";
const labels: Record<Hint, string> = {
  picture: "xem hình",
  definition: "giải thích bằng tiếng Anh",
  eliminate: "bỏ hai đáp án sai",
};

/** Hints for guessing a new word, each one clearer than the last. Nothing here is scored or saved. */
export function useGuessHints(word: Word | undefined, choices: readonly string[], answer: string) {
  const [used, setUsed] = useState(0);
  const hints: Hint[] = [
    ...(word && hasPicture(word.id) ? (["picture"] as const) : []),
    ...(word?.definition ? (["definition"] as const) : []),
    ...(choices.length === 4 ? (["eliminate"] as const) : []),
  ];
  const shown = hints.slice(0, used);
  return {
    word,
    shown,
    next: hints[used] as Hint | undefined,
    step: `${used + 1}/${hints.length}`,
    open: () => setUsed(used + 1),
    removed: shown.includes("eliminate") ? choices.filter((choice) => choice !== answer).slice(0, 2) : [],
  };
}

export function GuessHints({
  hints,
  busy,
  onSkip,
}: {
  hints: ReturnType<typeof useGuessHints>;
  busy: boolean;
  /** Opens the meaning without a guess. */
  onSkip: () => void;
}) {
  const { word, shown, next, step, open } = hints;
  return (
    <div className="guess-help">
      <div className="guess-cues" aria-live="polite">
        {word && shown.includes("picture") && <WordPicture id={word.id} size={64} />}
        {word && shown.includes("definition") && <p lang="en">{word.definition}</p>}
      </div>
      <div className="guess-buttons">
        {next && (
          <button type="button" className="button secondary" disabled={busy} onClick={open}>
            <Icon name="bulb" size={18} /> Gợi ý {step}: {labels[next]}
          </button>
        )}
        <button type="button" className="button secondary" disabled={busy} onClick={onSkip}>
          Xem nghĩa luôn
        </button>
      </div>
    </div>
  );
}
