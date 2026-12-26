const labels: Readonly<Record<string, string>> = {
  n: "danh từ",
  v: "động từ",
  adj: "tính từ",
  adv: "trạng từ",
  prep: "giới từ",
  phr: "cụm từ",
};
/** Vietnamese name of a part-of-speech code; an unknown code is shown as written. */
export const posLabel = (pos: string) => labels[pos.toLowerCase().replace(/\.$/, "")] ?? pos;
