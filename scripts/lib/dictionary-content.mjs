const POS = new Set(["n", "v", "adj", "adv", "prep", "conj", "pron", "det", "num", "int", "phr"]);
const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const text = (value) => typeof value === "string" && value.trim().length > 0;
const pairs = (value) =>
  value === undefined || (Array.isArray(value) && value.every((item) => text(item?.text) && text(item?.translation)));
const texts = (value) => value === undefined || (Array.isArray(value) && value.every(text));

export function validateDictionary(entries) {
  const ids = new Set();
  const names = new Set();
  const claim = (id) => {
    if (!text(id) || ids.has(id)) throw new Error(`Dictionary ID missing or duplicated: ${id}`);
    ids.add(id);
  };
  for (const entry of entries) {
    claim(entry.id);
    const name = entry.text?.toLowerCase();
    if (!text(name) || names.has(name)) throw new Error(`Dictionary text missing or duplicated: ${entry.id}`);
    names.add(name);
    if (!Array.isArray(entry.senses) || !entry.senses.length)
      throw new Error(`Dictionary entry has no sense: ${entry.id}`);
    for (const sense of entry.senses) {
      claim(sense.id);
      if (
        !sense.id.startsWith(`${entry.id}#`) ||
        !POS.has(sense.pos) ||
        !text(sense.meaning) ||
        !["dictionary", "book"].includes(sense.origin) ||
        !["draft", "reviewed"].includes(sense.status) ||
        !pairs(sense.examples) ||
        !pairs(sense.collocations) ||
        ![sense.synonyms, sense.antonyms, sense.topics, sense.usage].every(texts)
      )
        throw new Error(`Invalid dictionary sense: ${sense.id}`);
    }
  }
}

// Corrects a book word's own meaning and which example comes first. IDs, lessons and the headword never change here.
export function applyWordEdits(words, book) {
  if (book.version !== 1 || !Array.isArray(book.items)) throw new Error("Invalid book dictionary file");
  const items = new Map(book.items.map((item) => [item.wordId, item]));
  if (items.size !== book.items.length) throw new Error("Duplicate word in book dictionary file");
  const known = new Set(words.map((word) => word.id));
  for (const id of items.keys()) if (!known.has(id)) throw new Error(`Unknown word in book dictionary file: ${id}`);
  return words.map((word) => {
    const item = items.get(word.id);
    if (!item) throw new Error(`Word is not linked to the dictionary: ${word.id}`);
    const { pos, meaning, definition, also, firstExample, ...unknown } = item.edit ?? {};
    if (Object.keys(unknown).length) throw new Error(`Unsupported edit for ${word.id}: ${Object.keys(unknown)}`);
    if ([pos, meaning, definition].some((value) => value !== undefined && !text(value)))
      throw new Error(`Empty edit for ${word.id}`);
    if (also && !also.every((sense) => POS.has(sense.pos) && text(sense.meaning)))
      throw new Error(`Invalid extra sense for ${word.id}`);
    if (firstExample !== undefined && !word.examples[firstExample]) throw new Error(`Unknown example for ${word.id}`);
    return {
      ...word,
      // Questions use the first example, so it has to show the taught meaning.
      ...(firstExample !== undefined && {
        examples: [word.examples[firstExample], ...word.examples.filter((_, index) => index !== firstExample)],
      }),
      ...(pos && { pos }),
      ...(meaning && { meaning }),
      ...(definition && { definition }),
      ...(also && { also }),
    };
  });
}

// Merges the shared dictionary with one book. A book word whose taught meaning the dictionary lacks
// contributes that meaning as an extra sense (origin "book"), so every word links to at least one sense.
export function linkBook(entries, words, book) {
  const byId = new Map(entries.map((entry) => [entry.id, { ...entry, senses: [...entry.senses] }]));
  const wordById = new Map(words.map((word) => [word.id, word]));
  const report = { linked: 0, addedSenses: 0, addedEntries: 0 };
  const links = book.items.map((item) => {
    const word = wordById.get(item.wordId);
    let entry = byId.get(item.entryId);
    if (!entry) {
      entry = {
        id: item.entryId,
        text: word.text,
        ...(word.ipa && { ipa: { us: word.ipa } }),
        ...(word.family.length && {
          family: word.family.map(({ text, pos, meaning }) => ({ text, pos, meaning })),
        }),
        senses: [],
      };
      byId.set(entry.id, entry);
      report.addedEntries++;
    }
    if (entry.text.toLowerCase() !== word.text.toLowerCase())
      throw new Error(`Dictionary entry ${entry.id} does not match ${word.id}`);
    const senseIds = [...item.senseIds];
    for (const id of senseIds)
      if (!entry.senses.some((sense) => sense.id === id)) throw new Error(`Unknown dictionary sense: ${id}`);
    if (senseIds.length) report.linked++;
    else {
      const same = entry.senses.find((sense) => sense.origin === "book" && sense.meaning === word.meaning);
      if (same) senseIds.push(same.id);
      else {
        const id = `${entry.id}#${word.pos}-${word.id}`;
        const examples = word.examples.filter((example) => example.translation).slice(0, 2);
        entry.senses.unshift({
          id,
          pos: word.pos,
          meaning: word.meaning,
          definition: word.definition,
          ...(examples.length && { examples }),
          ...(word.synonyms.length && { synonyms: word.synonyms }),
          ...(word.antonyms.length && { antonyms: word.antonyms }),
          origin: "book",
          status: "reviewed",
        });
        senseIds.push(id);
        report.addedSenses++;
      }
    }
    return { wordId: word.id, lesson: word.lesson, entryId: entry.id, senseIds };
  });
  return { entries: [...byId.values()], links, report };
}

export async function readDictionary(read) {
  const files = await Promise.all(LETTERS.map((letter) => read(`content/dictionary/${letter}.json`)));
  files.forEach((file, index) => {
    if (file.version !== 1 || !file.entries.every((entry) => entry.text?.toLowerCase().startsWith(LETTERS[index])))
      throw new Error(`Invalid dictionary letter: ${LETTERS[index]}`);
  });
  const entries = files.flatMap((file) => file.entries);
  validateDictionary(entries);
  return entries;
}

// Static files served on demand: one per letter, one per lesson and a small search index.
export function dictionaryFiles(entries, books) {
  const sorted = [...entries].sort((a, b) => (a.text.toLowerCase() < b.text.toLowerCase() ? -1 : 1));
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const files = new Map();
  for (const letter of LETTERS)
    files.set(`${letter}.json`, {
      version: 1,
      entries: sorted.filter((entry) => entry.text.toLowerCase().startsWith(letter)),
    });
  files.set("index.json", {
    version: 1,
    words: sorted.map((entry) => [entry.text, entry.senses[0].pos, entry.senses[0].meaning]),
  });
  for (const { id, links } of books)
    for (const [lesson, own] of Map.groupBy(links, (link) => link.lesson))
      files.set(`${id}/${lesson}.json`, {
        version: 1,
        words: own.map(({ wordId, entryId, senseIds }) => ({ wordId, senseIds, entry: byId.get(entryId) })),
      });
  return files;
}
