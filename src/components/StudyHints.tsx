import { isSemanticHint, type StudyHintOffer } from "../domain/study-hints";
import type { SemanticHint, StudyHint, StudyHintKind } from "../domain/types";

const cueLabels: Record<SemanticHint["kind"], string> = {
  example: "Câu ví dụ",
  definition: "Định nghĩa",
  synonym: "Đồng nghĩa",
};
const steps: Record<StudyHintKind, string> = {
  example: "xem câu ví dụ",
  definition: "xem định nghĩa tiếng Anh",
  synonym: "xem từ đồng nghĩa",
  letter: "mở thêm một chữ",
  prefix: "mở phần đầu",
  suffix: "mở phần cuối",
  pronunciation: "nghe phát âm",
  eliminate: "bỏ hai đáp án sai",
};

/** One button naming the next hint; each press gives a clearer one, and it warns before the first that costs. */
export function StudyHintButton({
  next,
  busy,
  helped,
  onUse,
}: {
  next?: StudyHintOffer;
  busy: boolean;
  /** This question already counts as a miss, so there is nothing left to warn about. */
  helped: boolean;
  onUse: (offer: StudyHintOffer) => void;
}) {
  if (!next) return null;
  return (
    <button
      type="button"
      className="text-link study-hint-trigger"
      aria-keyshortcuts="H"
      disabled={busy}
      onClick={() => onUse(next)}
    >
      <span>
        Gợi ý: {steps[next.hint.kind]}
        {next.price === "assisted" && !helped && <small>Dùng thì tính là chưa nhớ</small>}
      </span>
    </button>
  );
}

export function StudyHintCues({
  hints,
  replayPronunciation,
}: {
  hints: readonly StudyHint[];
  replayPronunciation?: () => void;
}) {
  const semantic = hints.filter(isSemanticHint);
  const pronunciation = replayPronunciation && hints.some(({ kind }) => kind === "pronunciation");
  return (
    <div className="study-hint-cues" aria-live="polite">
      {semantic.length > 0 && (
        <dl>
          {semantic.map(({ kind, value }) => (
            <div key={kind}>
              <dt>{cueLabels[kind]}</dt>
              <dd lang="en">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {pronunciation && (
        <button type="button" className="text-link" onClick={replayPronunciation}>
          Nghe lại gợi ý phát âm
        </button>
      )}
    </div>
  );
}
