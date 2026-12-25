import { mkdir, readFile, writeFile } from "node:fs/promises";

// Converts the vocab-learn dictionary (data/dictionary/dictionary.json) into content/dictionary/<letter>.json.
// Usage: node scripts/import-dictionary.mjs <path to dictionary.json>
const source = process.argv[2];
if (!source) throw new Error("Usage: node scripts/import-dictionary.mjs <dictionary.json>");
const { words, senses } = JSON.parse(await readFile(source, "utf8"));
const byWord = Map.groupBy(senses, (sense) => sense.wordId);
const filled = (value) => (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== "");
const compact = (value) => Object.fromEntries(Object.entries(value).filter(([, item]) => filled(item)));
const plain = ({ en, vi }) => ({ text: en, translation: vi });

const entries = words.map((word) =>
  compact({
    id: word.id,
    text: word.text,
    ipa: word.ipa,
    forms: word.forms,
    family: word.family?.map(({ text, pos, meaning }) => ({ text, pos, meaning })),
    senses: (byWord.get(word.id) ?? []).map((sense) =>
      compact({
        id: sense.id,
        pos: sense.pos,
        meaning: sense.meaningVi,
        definition: sense.definitionEn,
        examples: sense.examples?.map(plain),
        collocations: sense.collocations?.map(plain),
        synonyms: sense.synonyms,
        antonyms: sense.antonyms,
        topics: sense.topics,
        usage: sense.usage,
        origin: "dictionary",
        status: sense.status === "reviewed" ? "reviewed" : "draft",
      }),
    ),
  }),
);
const output = new URL("../content/dictionary/", import.meta.url);
await mkdir(output, { recursive: true });
for (const letter of "abcdefghijklmnopqrstuvwxyz") {
  const own = entries.filter((entry) => entry.text.toLowerCase().startsWith(letter));
  // One entry per line keeps review diffs readable without a multi-megabyte pretty print.
  const lines = own.map((entry) => JSON.stringify(entry)).join(",\n");
  await writeFile(new URL(`${letter}.json`, output), `{"version":1,"entries":[\n${lines}\n]}\n`);
}
console.log(`Imported ${entries.length} words, ${senses.length} senses.`);
