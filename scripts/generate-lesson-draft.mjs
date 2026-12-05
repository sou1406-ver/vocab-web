import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { buildToeic600 } from "./books/toeic-600.mjs";
import { validateLessonContent } from "./lib/lesson-content.mjs";

const root = new URL("../", import.meta.url);
const [rawId, mode, input, ...args] = process.argv.slice(2);
const lesson = Number(rawId);
if (![1, 2].includes(lesson) || !["--prompt", "--from", "--with"].includes(mode))
  throw new Error(
    "Usage: node scripts/generate-lesson-draft.mjs <1|2> [--prompt | --from JSON | --with local-program [...args]]",
  );
const { payload } = await buildToeic600(root);
const metadata = payload.lessons.find((item) => item.id === lesson);
const terms = payload.words
  .filter((item) => item.lesson === lesson)
  .map(({ id, text, pos }) => ({ wordId: id, text, pos }));
const sections = ["words", "context", "families", "listening", "reading"];
const prompt = `Author original TOEIC practice for lesson ${lesson}, ${metadata.title}. Use these catalog IDs: ${JSON.stringify(terms)}.
Keep all status fields draft. Do not reproduce any textbook wording. Use one workplace theme. Write no markdown, only JSON.
Follow this schema and change all sample scenarios/content:
${await readFile(new URL("content/books/toeic-600/lessons/1.json", root), "utf8")}
Use exactly 12 words, two bilingual examples each, ≤8 words per English definition and ≤6 per Vietnamese gloss.
Write a 150–200 word context with numbered {{1}} through {{12}}, bank ordered to match the answer indexes.
Write 6 families × 3 forms, six Part 5 items with related forms, two Part 2 items, three questions each for Parts 3 and 4,
three numbered Part 6 blanks, and five Part 7 questions including at least one closest-meaning question.
Only add wordId to a question if vocabulary is specifically tested.`;

if (mode === "--prompt") {
  console.log(prompt);
} else {
  if (!input) throw new Error("Provide the authored JSON path or the local generator executable.");
  const source =
    mode === "--from"
      ? await readFile(input, "utf8")
      : execFileSync(input, args, { input: prompt, encoding: "utf8", timeout: 300_000, maxBuffer: 1_000_000 });
  const draft = JSON.parse(source);
  if (draft.lesson !== lesson) throw new Error("The authored lesson number does not match the requested pilot.");
  for (const section of sections) draft[section].status = "draft";
  validateLessonContent(draft, payload.words);
  console.log(JSON.stringify(draft, null, 2));
}
