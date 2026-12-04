import { Wind, Shield, CircleDot, Sparkles, Sun, Orbit, Hexagon, Gem, Zap, CloudSun, Crown } from "lucide-react";
import { cultivationOf } from "../domain/cultivation";
import { UserAvatar } from "./UserAvatar";
import { RealmOrnament } from "./RealmOrnament";

const badges = [Wind, Shield, CircleDot, Sparkles, Sun, Orbit, Hexagon, Gem, Zap, CloudSun, Crown];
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
  const Badge = badges[realm.index - 1];
  return (
    <span
      className={`cultivation-avatar cultivation-avatar--${realm.index}`}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : `Avatar cảnh giới ${realm.name}`}
    >
      <UserAvatar seed={seed} />
      {!compact && <RealmOrnament realm={realm.index} />}
      {Badge && (
        <span className="cultivation-avatar-badge" aria-hidden="true">
          <Badge />
        </span>
      )}
    </span>
  );
}
