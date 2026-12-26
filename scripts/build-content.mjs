import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { buildClozeContent } from "./build-cloze-content.mjs";
import { buildToeic600 } from "./books/toeic-600.mjs";
import { buildWordList } from "./books/word-list.mjs";
import { validateRootsContent } from "./lib/roots-content.mjs";
import { learningFingerprintPayload } from "./lib/lexicon-content.mjs";
import { dictionaryFiles, linkBook, readDictionary, validateDictionary } from "./lib/dictionary-content.mjs";

// Each book is declared in content/books/<id>/book.json and converted by the builder it names.
// Output: src/content/books/<id>/*.json, public/exercises/<id>/ and src/content/books/registry.ts.
const builders = { "toeic-600": buildToeic600, "word-list": buildWordList };
const root = new URL("../", import.meta.url);
const read = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));
const BOOK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const books = [];
for (const entry of (await readdir(new URL("content/books/", root), { withFileTypes: true })).sort((a, b) =>
  a.name.localeCompare(b.name),
)) {
  if (!entry.isDirectory()) continue;
  const book = await read(`content/books/${entry.name}/book.json`);
  if (book.id !== entry.name || !BOOK_ID.test(book.id)) throw new Error(`Book id must match folder: ${entry.name}`);
  if (!book.title?.trim() || !book.shortTitle?.trim()) throw new Error(`Book ${book.id} needs title and shortTitle`);
  const build = builders[book.builder];
  if (!build) throw new Error(`Unknown builder for ${book.id}: ${book.builder}`);
  books.push({ book, ...(await build(root, book)) });
}
if (!books.length) throw new Error("No books in content/books/");
// The original book keeps its first registry slot so it stays the default for existing learners.
books.sort((a, b) => Number(Boolean(b.book.legacyWordIds)) - Number(Boolean(a.book.legacyWordIds)));

const owners = new Map();
for (const { book, payload } of books) {
  const { words, lessons, topics } = payload;
  if (words.length !== book.expectedEntries || lessons.length !== book.expectedLessons)
    throw new Error(`Expected ${book.expectedEntries} words and ${book.expectedLessons} lessons in ${book.id}`);
  for (const word of words) {
    // New books namespace IDs so progress stored by word ID can never collide across books.
    if (!book.legacyWordIds && !word.id.startsWith(`${book.id}:`))
      throw new Error(`Word ID must start with "${book.id}:": ${word.id}`);
    if (owners.has(word.id)) throw new Error(`Word ID ${word.id} is used by ${owners.get(word.id)} and ${book.id}`);
    owners.set(word.id, book.id);
  }
  for (const lesson of lessons) {
    if (!topics.some((t) => t.id === lesson.topicId)) throw new Error(`Unknown topic: ${book.id}/${lesson.topicId}`);
    if (!words.some((w) => w.lesson === lesson.id)) throw new Error(`Empty lesson: ${book.id}/${lesson.id}`);
  }
}

// Root expansion is validated separately and never participates in the catalog hash.
const rootsContent = validateRootsContent(await read("content/roots/roots.json"), new Set(owners.keys()));
console.log(`Roots: ${rootsContent.roots.length} groups validated.`);
const output = new URL("src/content/books/", root);
await rm(output, { recursive: true, force: true });
await rm(new URL("public/exercises/", root), { recursive: true, force: true });
for (const { book, payload, warnings, part5, lexiconSource, lexiconReport } of books) {
  const directory = new URL(`${book.id}/`, output);
  await mkdir(directory, { recursive: true });
  // Fingerprint covers learning content only, so book metadata edits never invalidate sessions.
  const version = createHash("sha256")
    .update(JSON.stringify(learningFingerprintPayload(payload)))
    .digest("hex")
    .slice(0, 12);
  const write = (file, value, pretty) =>
    writeFile(new URL(file, directory), JSON.stringify(value, null, pretty ? 2 : undefined) + "\n");
  const exercises = await buildClozeContent(book.id, payload.words, payload.lessons, part5);
  const { builder: _builder, ...meta } = book;
  await write("book.json", meta, true);
  if (lexiconSource) await write("lexicon-source.json", lexiconSource);
  await write("catalog.json", { version, ...payload });
  await write(
    "report.json",
    { version, words: payload.words.length, lessons: payload.lessons.length, lexicon: lexiconReport, warnings },
    true,
  );
  await write("exercise-manifest.json", exercises.manifest);
  await write("exercise-report.json", exercises.report, true);
  console.log(
    `${book.id}: ${payload.words.length} words, ${payload.lessons.length} lessons, ${warnings.length} warnings, catalog ${version}.`,
  );
}

// The dictionary is served from public/ and loaded per lesson or letter, so it never grows the app bundle
// and never takes part in the catalog fingerprint.
let dictionary = await readDictionary(read);
const dictionaryBooks = [];
for (const { book, dictionary: source } of books) {
  if (!source) continue;
  const linked = linkBook(dictionary, source.words, source.book);
  dictionary = linked.entries;
  dictionaryBooks.push({ id: book.id, links: linked.links });
  console.log(`${book.id} dictionary links`, JSON.stringify(linked.report));
}
validateDictionary(dictionary);
const dictionaryOutput = new URL("public/dictionary/", root);
await rm(dictionaryOutput, { recursive: true, force: true });
for (const { id } of dictionaryBooks) await mkdir(new URL(`${id}/`, dictionaryOutput), { recursive: true });
for (const [file, value] of dictionaryFiles(dictionary, dictionaryBooks))
  await writeFile(new URL(file, dictionaryOutput), JSON.stringify(value) + "\n");
console.log(`Dictionary: ${dictionary.length} words.`);

const name = (id) => id.replace(/-(\w)/g, (_, c) => c.toUpperCase()).replace(/^\d/, "_$&");
await writeFile(
  new URL("registry.ts", output),
  [
    "// Generated by scripts/build-content.mjs. Do not edit.",
    ...books.flatMap(({ book: { id }, lexiconSource }) => [
      `import ${name(id)}Book from "./${id}/book.json";`,
      `import ${name(id)}Catalog from "./${id}/catalog.json";`,
      ...(lexiconSource ? [`import ${name(id)}Lexicon from "./${id}/lexicon-source.json";`] : []),
      `import ${name(id)}Exercises from "./${id}/exercise-manifest.json";`,
    ]),
    "",
    "export const registry = [",
    ...books.map(
      ({ book: { id }, lexiconSource }) =>
        `  { lexiconSource: ${lexiconSource ? name(id) + "Lexicon" : "undefined"}, meta: ${name(id)}Book, catalog: ${name(id)}Catalog, exercises: ${name(id)}Exercises },`,
    ),
    "];",
    "",
  ].join("\n"),
);
