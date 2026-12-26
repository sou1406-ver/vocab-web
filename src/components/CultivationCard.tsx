"use client";

import Link from "next/link";
import { useApp } from "../state/provider";
import { bookOfWord, books } from "../data/catalog";
import { cultivationOf, countLearnedWords } from "../domain/cultivation";
import { CultivationAvatar } from "./CultivationAvatar";
import { ProgressBar } from "../shared/ui";

export function CultivationCard({
  action = { href: "/leaderboard", label: "Bảng tu luyện" },
  variant,
}: {
  action?: { href: string; label: string };
  variant?: "today" | "progress" | "board";
}) {
  const { data } = useApp();
  const count = countLearnedWords(data.progress, (id) => Boolean(bookOfWord(id)));
  const realm = cultivationOf(count);
  const total = books.reduce((sum, { catalog }) => sum + catalog.words.length, 0);
  const nextRealm =
    realm.next === null
      ? "Đã đạt cảnh giới cao nhất. Tiếp tục ôn để nhớ vững hơn."
      : `Còn ${realm.next - count} từ tới ${cultivationOf(realm.next).name}.`;
  const seed = data.settings.avatarSeed ?? (data.settings.name.trim() || "Vocab guest");
  const nextStep = variant === "board" && realm.next !== null ? cultivationOf(realm.next) : null;
  return (
    <section
      className={`panel cultivation-card${variant ? ` cultivation-card-${variant}` : ""}`}
      aria-labelledby="cultivation-title"
    >
      <CultivationAvatar words={count} seed={seed} decorative />
      <div className="cultivation-card-copy">
        {variant !== "board" && <p className="today-realm-label">Cảnh giới</p>}
        <h2 id="cultivation-title">{realm.name}</h2>
        {variant === "board" && (
          <p>
            <strong>
              {count}/{total}
            </strong>{" "}
            từ đã học qua kiểm tra
          </p>
        )}
        <div className="cultivation-meter">
          <ProgressBar value={realm.progress} label={`Tiến tới cảnh giới tiếp theo: ${Math.round(realm.progress)}%`} />
        </div>
        <p className="muted">{nextRealm}</p>
        {variant === "board" && (
          <Link href={action.href} className="button primary">
            {action.label}
          </Link>
        )}
      </div>
      {nextStep && (
        <div className="cultivation-next">
          <CultivationAvatar words={nextStep.words} seed={seed} decorative />
          <p>
            Tiếp theo
            <strong>{nextStep.name}</strong>
            {nextStep.words} từ
          </p>
        </div>
      )}
      {variant === "progress" && (
        <Link href={action.href} className="button secondary">
          {action.label}
        </Link>
      )}
    </section>
  );
}
