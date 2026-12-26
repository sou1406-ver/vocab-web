import type { Snapshot, Word } from "../domain/types";

export const exportScopes = [
  { id: "learned", label: "Từ đã học" },
  { id: "saved", label: "Từ đã lưu" },
  { id: "mistakes", label: "Từ từng làm sai" },
  { id: "all", label: "Tất cả từ trong sách" },
] as const;
export type ExportScope = (typeof exportScopes)[number]["id"];

export function wordsToExport(words: readonly Word[], data: Snapshot, scope: ExportScope): Word[] {
  if (scope === "all") return [...words];
  if (scope === "saved") return words.filter((word) => data.savedWords?.includes(word.id));
  return words.filter((word) =>
    scope === "learned" ? data.progress[word.id]?.tested : (data.progress[word.id]?.incorrect ?? 0) > 0,
  );
}
const cell = (value: string) => `"${value.replaceAll('"', '""')}"`;
/** A table for Excel or Sheets. The byte order mark makes Excel read Vietnamese correctly. */
export function toCsv(words: readonly Word[]) {
  const rows = words.map(({ text, ipa, pos, meaning, examples, lesson }) => [
    text,
    ipa,
    pos,
    meaning,
    examples[0]?.text ?? "",
    examples[0]?.translation ?? "",
    lesson ? String(lesson) : "",
  ]);
  const head = ["Từ", "Phiên âm", "Từ loại", "Nghĩa", "Ví dụ", "Dịch ví dụ", "Bài"];
  return `\uFEFF${[head, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
/** Anki's plain text import: one card a line, front and back split by a tab, HTML allowed. */
export function toAnki(words: readonly Word[]) {
  const safe = (value: string) =>
    value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replace(/\s+/g, " ").trim();
  const cards = words.map(({ text, ipa, meaning, examples }) => {
    const example = examples[0] ? `<br><i>${safe(examples[0].text)}</i>` : "";
    return `${safe(text)}${ipa ? `<br>${safe(ipa)}` : ""}\t${safe(meaning)}${example}`;
  });
  return `#separator:tab\n#html:true\n${cards.join("\n")}\n`;
}
