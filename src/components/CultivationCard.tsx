"use client";

import Link from "next/link";
import { useApp } from "../state/provider";
import { activeBook, bookOfWord } from "../data/catalog";
import { cultivationOf, countLearnedWords } from "../domain/cultivation";
import { CultivationAvatar } from "./CultivationAvatar";
import { ProgressBar } from "../shared/ui";

export function CultivationCard({
  action = { href: "/leaderboard", label: "Bảng tu luyện" },
  stableCount,
  variant,
}: {
  action?: { href: string; label: string };
  stableCount?: number;
  variant?: "progress" | "board";
}) {
  const { data } = useApp();
  const count = countLearnedWords(data.progress, (id) => Boolean(bookOfWord(id)));
  const realm = cultivationOf(count);
  const total = activeBook(data.settings).catalog.words.length;
  const onToday = stableCount !== undefined;
  const onProgress = variant === "progress";
  const nextRealm =
    realm.next === null
      ? "Đã đạt cảnh giới cao nhất. Tiếp tục ôn để nhớ vững hơn."
      : `Còn ${realm.next - count} từ tới ${cultivationOf(realm.next).name}.`;
  const seed = data.settings.avatarSeed ?? (data.settings.name.trim() || "Vocab guest");
  const nextStep = variant === "board" && realm.next !== null ? cultivationOf(realm.next) : null;
  return (
    <section
      className={`panel cultivation-card${onToday ? " cultivation-card-today" : ""}${variant ? ` cultivation-card-${variant}` : ""}`}
      aria-labelledby="cultivation-title"
    >
      <CultivationAvatar words={count} seed={seed} decorative />
      <div className="cultivation-card-copy">
        {(onToday || onProgress) && <p className="today-realm-label">Cảnh giới</p>}
        <h2 id="cultivation-title">{realm.name}</h2>
        {!onProgress && (
          <p>
            <strong>
              {stableCount ?? count}/{total}
            </strong>{" "}
            {onToday ? "nhớ ổn định" : "từ đã học qua kiểm tra"}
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
      {variant !== "board" && (
        <Link href={action.href} className="button secondary">
          {action.label}
        </Link>
      )}
    </section>
  );
}
