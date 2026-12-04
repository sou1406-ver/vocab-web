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
  progressCount,
}: {
  action?: { href: string; label: string };
  stableCount?: number;
  progressCount?: number;
}) {
  const { data } = useApp();
  const count = countLearnedWords(data.progress, (id) => Boolean(bookOfWord(id)));
  const realm = cultivationOf(count);
  const total = activeBook(data.settings).catalog.words.length;
  const onToday = stableCount !== undefined;
  const compact = progressCount !== undefined;
  const nextRealm =
    realm.next === null
      ? "Đã đạt cảnh giới cao nhất. Tiếp tục ôn để nhớ vững hơn."
      : `Còn ${realm.next - count} từ tới ${cultivationOf(realm.next).name}.`;
  return (
    <section
      className={`panel cultivation-card${onToday ? " cultivation-card-today" : compact ? " cultivation-card-progress" : ""}`}
      aria-labelledby="cultivation-title"
    >
      <CultivationAvatar
        words={count}
        seed={data.settings.avatarSeed ?? (data.settings.name.trim() || "Vocab guest")}
        decorative
        compact={compact}
      />
      <div className="cultivation-card-copy">
        {onToday && <p className="today-realm-label">Cảnh giới</p>}
        <h2 id="cultivation-title">{realm.name}</h2>
        {compact && <p className="muted">{nextRealm}</p>}
        <p>
          <strong>
            {stableCount ?? progressCount ?? count}/{total}
          </strong>{" "}
          {onToday ? "nhớ ổn định" : compact ? "đã học" : "từ đã học qua kiểm tra"}
        </p>
        {!compact && (
          <>
            <div className="cultivation-meter">
              <ProgressBar
                value={realm.progress}
                label={`Tiến tới cảnh giới tiếp theo: ${Math.round(realm.progress)}%`}
              />
            </div>
            <p className="muted">{nextRealm}</p>
          </>
        )}
      </div>
      <Link href={action.href} className={onToday || compact ? "button secondary" : "button primary"}>
        {action.label}
      </Link>
    </section>
  );
}
