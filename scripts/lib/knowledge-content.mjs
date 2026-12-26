import assert from "node:assert/strict";

const text = (value) => typeof value === "string" && value.trim() !== "";
export const readingTerms = (paragraph) =>
  [...paragraph.matchAll(/\[\[([^|\]]+)\|([^\]]+)\]\]/g)].map((match) => match[1]);

function validateQuestions(slug, questions) {
  assert(Array.isArray(questions) && questions.length >= 2, `${slug}: needs at least 2 questions`);
  for (const { prompt, options, answer, why } of questions) {
    assert(text(prompt) && text(why), `${slug}: question needs a prompt and a reason`);
    assert(options?.length === 4 && new Set(options).size === 4 && options.every(text), `${slug}: 4 different options`);
    assert(options.includes(answer), `${slug}: answer is not an option: ${answer}`);
  }
}
function validateHead(entry, slugs) {
  assert.match(entry.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert(!slugs.has(entry.slug), `Duplicate article slug: ${entry.slug}`);
  slugs.add(entry.slug);
  assert(text(entry.title) && text(entry.description), `${entry.slug}: missing title or description`);
  assert(Number.isInteger(entry.minutes) && entry.minutes > 0, `${entry.slug}: invalid minutes`);
  assert(["draft", "reviewed"].includes(entry.status), `${entry.slug}: invalid status`);
}
/** @param {any[]} readings @param {{ words: { id: string }[], topics: { id: string }[], lessons: { id: number, topicId: string }[] }} catalog */
export function validateReadings(readings, catalog, slugs = new Set()) {
  const words = new Set(catalog.words.map(({ id }) => id));
  for (const reading of readings) {
    validateHead(reading, slugs);
    const lesson = catalog.lessons.find(({ id }) => id === reading.lessonId);
    assert(lesson && lesson.topicId === reading.topicId, `${reading.slug}: lesson and topic do not match`);
    assert(reading.paragraphs?.length && reading.phrases?.length, `${reading.slug}: missing text or phrases`);
    for (const { en, vi } of [...reading.paragraphs, ...reading.phrases])
      assert(text(en) && text(vi), `${reading.slug}: every English line needs a translation`);
    const terms = reading.paragraphs.flatMap(({ en }) => readingTerms(en));
    assert(terms.length, `${reading.slug}: no linked words`);
    for (const id of terms) assert(words.has(id), `${reading.slug}: unknown vocabulary ID: ${id}`);
    validateQuestions(reading.slug, reading.questions);
  }
}
/** @param {any[]} notes */
export function validateGrammar(notes, slugs = new Set()) {
  for (const note of notes) {
    validateHead(note, slugs);
    assert(["co-ban", "toeic", "tu-long"].includes(note.level), `${note.slug}: invalid level`);
    assert(note.sections?.length, `${note.slug}: no sections`);
    for (const { heading, text: lines, table, examples = [] } of note.sections) {
      assert(text(heading) && Array.isArray(lines) && lines.every(text), `${note.slug}: invalid section`);
      if (table)
        assert(
          table.head.length && table.rows.length && table.rows.every((row) => row.length === table.head.length),
          `${note.slug}: uneven table in ${heading}`,
        );
      for (const { en, vi } of examples) assert(text(en) && text(vi), `${note.slug}: example needs a translation`);
    }
    for (const { wrong, right, why } of note.mistakes ?? [])
      assert(text(wrong) && text(right) && text(why) && wrong !== right, `${note.slug}: invalid mistake`);
    validateQuestions(note.slug, note.questions);
  }
}
