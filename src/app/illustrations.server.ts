import { statSync } from "node:fs";
import { join } from "node:path";

export function illustrationPath(group: "topics" | "states", id: string) {
  if (!/^[a-z0-9-]+$/.test(id)) return undefined;
  const path = `/illustrations/${group}/${id}.webp`;
  const file = statSync(join(process.cwd(), "public", path), { throwIfNoEntry: false });
  return file?.isFile() && file.size > 0 && file.size <= 40_000 ? path : undefined;
}
