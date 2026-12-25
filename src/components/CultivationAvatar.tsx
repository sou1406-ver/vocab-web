import { cultivationOf } from "../domain/cultivation";
import { UserAvatar } from "./UserAvatar";
import { RealmOrnament } from "./RealmOrnament";

export function CultivationAvatar({
  words,
  seed = "Vocab guest",
  decorative = false,
  compact = false,
}: {
  words: number;
  seed?: string;
  decorative?: boolean;
  compact?: boolean;
}) {
  const realm = cultivationOf(words);
  return (
    <span
      className={`cultivation-avatar cultivation-avatar--${realm.index}${compact ? " is-compact" : ""}`}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : `Avatar cảnh giới ${realm.name}`}
    >
      {!compact && <RealmOrnament realm={realm.index} />}
      <UserAvatar seed={seed} />
    </span>
  );
}
