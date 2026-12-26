import { readBookLexicon } from "./lib/book-lexicon.mjs";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { validateRootsContent } from "./lib/roots-content.mjs";
import { validateLexicon } from "./lib/lexicon-content.mjs";
import { validatePassage } from "./lib/passage-content.mjs";
import { validateClips, validateReviewSentences, validateWriting } from "./lib/clip-content.mjs";
import { validateDictationFilms, validatePart5, validateStories } from "./lib/daily-content.mjs";
import { validateGrammar, validateReadings } from "./lib/knowledge-content.mjs";
import { familyForms } from "./lib/word-forms.mjs";
import { validateLessonContent } from "./lib/lesson-content.mjs";
const root = new URL("../", import.meta.url);
const json = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));
const bookIds = (await readdir(new URL("src/content/books/", root), { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
assert(bookIds.length, "No generated books; run npm run data:catalog");
const registry = await readFile(new URL("src/content/books/registry.ts", root), "utf8");
const ids = new Set();
const summaries = [];
for (const id of bookIds) {
  const [book, catalog] = await Promise.all([
    json(`src/content/books/${id}/book.json`),
    json(`src/content/books/${id}/catalog.json`),
  ]);
  const clips = await json(`content/books/${id}/clips.json`);
  const writing = await json(`content/books/${id}/writing.json`);
  validateClips(clips, catalog.words);
  validateWriting(writing, catalog.words, familyForms);
  validateReviewSentences(await json(`content/books/${id}/review-sentences.json`), catalog.words, [
    ...clips.map(({ line }) => line.en),
    ...writing.flatMap(({ models }) => models),
    ...catalog.words.flatMap(({ examples }) => examples.map(({ text }) => text)),
  ]);
  if (id === "toeic-600") {
    const { lexiconReport } = await readBookLexicon(json, catalog.words, id);
    console.log("Canonical lexicon", JSON.stringify(lexiconReport));
    for (const lesson of [1, 19])
      validatePassage(await json(`content/books/${id}/passages/${lesson}.json`), catalog.words);
    validatePart5(await json(`content/books/${id}/part5.json`), catalog.words);
    validateStories(await json(`content/books/${id}/stories.json`), catalog.words);
    validateDictationFilms(await json(`content/books/${id}/dictation-films.json`), clips);
    for (const lesson of [1, 2])
      validateLessonContent(await json(`content/books/${id}/lessons/${lesson}.json`), catalog.words);
  }
  assert.equal(book.id, id, `Book folder ${id} has id ${book.id}`);
  assert(registry.includes(`"./${id}/catalog.json"`), `Book ${id} missing from registry`);
  assert.equal(catalog.words.length, book.expectedEntries, `${id}: entry count mismatch`);
  assert.equal(catalog.lessons.length, book.expectedLessons, `${id}: lesson count mismatch`);
  for (const word of catalog.words) {
    if (word.lexeme) {
      validateLexicon({ version: 1, entries: [word.lexeme] });
      assert(
        word.lexeme.senses.every((sense) => sense.status === "reviewed"),
        `${id}: unpublished sense in bundle`,
      );
      assert(word.learningItems?.length && word.learningItems[0].id === word.id, `${id}: broken legacy alias`);
    }
    assert(book.legacyWordIds || word.id.startsWith(`${id}:`), `${id}: word ID must start with "${id}:": ${word.id}`);
    assert(!ids.has(word.id), `Duplicate word ID across books: ${word.id}`);
    ids.add(word.id);
  }
  summaries.push(`${id}: ${catalog.words.length} entries/${catalog.lessons.length} lessons`);
}
validateRootsContent(await json("content/roots/roots.json"), ids);
const articles = await json("content/knowledge/manifest.json");
const slugs = new Set();
for (const article of articles) {
  assert.match(article.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert(!slugs.has(article.slug), "Duplicate article slug");
  slugs.add(article.slug);
  for (const field of ["title", "description", "version", "targetLanguage", "explanationLanguage", "source"])
    assert(typeof article[field] === "string" && article[field].trim(), `Missing ${field}`);
  assert(typeof article.published === "boolean");
  const mdx = await readFile(new URL(`content/knowledge/${article.slug}.mdx`, root), "utf8");
  // Controlled repo authoring requires literal Term IDs, so this check never executes MDX.
  const terms = [...mdx.matchAll(/<Term\s+itemId="([^"]+)"\s+label="([^"]+)"/g)];
  assert.equal((mdx.match(/<Term\b/g) ?? []).length, terms.length, "Term must have literal itemId and label");
  const linked = new Set(terms.map((term) => term[1]));
  assert.deepEqual([...linked].sort(), [...new Set(article.itemIds)].sort(), "Article manifest links differ from MDX");
  for (const id of linked) assert(ids.has(id), `Unknown vocabulary ID: ${id}`);
}
const readings = await json("content/knowledge/readings.json");
validateReadings(readings, await json("src/content/books/toeic-600/catalog.json"), slugs);
const easyReadings = await json("content/knowledge/easy-readings.json");
validateReadings(easyReadings, await json("src/content/books/mat-goc/catalog.json"), slugs);
const grammar = await json("content/knowledge/grammar.json");
validateGrammar(grammar, slugs);
console.log(
  `Validated ${readings.length} TOEIC readings, ${easyReadings.length} easy readings, ${grammar.length} grammar notes`,
);
console.log(
  `Validated ${articles.length} article(s), ${summaries.join("; ")}; no duplicate IDs or broken vocabulary links.`,
);
