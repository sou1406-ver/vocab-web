const KEYS = ["A", "B", "C", "D"];

/** Replaces broken example sentences. `from` must still match, so a stale correction fails the build. */
export function correctExamples(words, corrections) {
  const pending = new Set(Object.keys(corrections));
  const next = words.map((word) => {
    const fix = corrections[word.id];
    if (!fix) return word;
    if (!word.examples.some(({ text }) => text === fix.from)) throw new Error(`Stale example correction: ${word.id}`);
    pending.delete(word.id);
    return {
      ...word,
      examples: word.examples.map((example) =>
        example.text === fix.from ? { text: fix.text, translation: fix.translation ?? example.translation } : example,
      ),
    };
  });
  if (pending.size) throw new Error(`Unknown word in example corrections: ${[...pending]}`);
  return next;
}

/** Replaces synonym or antonym lists that mix in another part of speech or a meaning the book does not teach. */
export function correctRelations(words, corrections) {
  const known = new Set(words.map(({ id }) => id));
  const unknown = Object.keys(corrections).filter((id) => !known.has(id));
  if (unknown.length) throw new Error(`Unknown word in relation corrections: ${unknown}`);
  return words.map((word) => ({ ...word, ...corrections[word.id] }));
}

/** Fixes Part 5 questions by "lesson:number" and closes sentences the scan left without a full stop. */
export function correctPart5(lessons, corrections) {
  const pending = new Set(Object.keys(corrections));
  const next = Object.fromEntries(
    Object.entries(lessons).map(([lesson, content]) => [
      lesson,
      {
        ...content,
        part5: content.part5?.map((question) => {
          const key = `${lesson}:${question.n}`;
          const fix = corrections[key] ?? {};
          pending.delete(key);
          const options = fix.options ?? KEYS.map((letter) => question.options[letter]);
          const answer = fix.answer === undefined ? question.answer : KEYS[options.indexOf(fix.answer)];
          if (!answer) throw new Error(`Corrected answer is not an option: ${key}`);
          const text = (fix.text ?? question.text).trim();
          return {
            ...question,
            text: /[.?!]["”]?$/.test(text) ? text : `${text}.`,
            options: Object.fromEntries(KEYS.map((letter, index) => [letter, options[index]])),
            answer,
          };
        }),
      },
    ]),
  );
  if (pending.size) throw new Error(`Unknown question in Part 5 corrections: ${[...pending]}`);
  return next;
}
