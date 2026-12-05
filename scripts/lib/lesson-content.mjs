import { familyForms, normalizeForm } from "./word-forms.mjs";

const check = (condition, path, message) => {
  if (!condition) throw new Error(`Lesson content ${path}: ${message}`);
};
const isText = (value) => typeof value === "string" && value.trim().length > 0;
const exactCount = (value, count) => Array.isArray(value) && value.length === count;
const unique = (values) => new Set(values).size === values.length;
const wordCount = (text) => (text.normalize("NFC").match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu) ?? []).length;
const blankPattern = /\{\{([^{}]*)\}\}/g;

function checkPlaceholders(passage, count, path, ordered = false) {
  const markers = [...passage.matchAll(blankPattern)].map((match) => match[1]);
  const expected = Array.from({ length: count }, (_, i) => String(i + 1));
  check(
    markers.length === count &&
      unique(markers) &&
      expected.every((marker, i) => (ordered ? markers[i] === marker : markers.includes(marker))) &&
      !/[{}]/.test(passage.replace(blankPattern, "")),
    path,
    `expected one placeholder each from {{1}} to {{${count}}}${ordered ? " in order" : ""}`,
  );
}

const containsForm = (sentence, form) => {
  const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(normalizeForm(sentence));
};

/** @param {unknown} value */
export function validateLessonContent(value, words) {
  const lesson = /** @type {any} */ (value);
  check(Number.isInteger(lesson?.lesson) && lesson.lesson > 0, "lesson", "expected a positive lesson number");
  const catalog = new Map(words.filter((word) => word.lesson === lesson.lesson).map((word) => [word.id, word]));
  check(catalog.size === 12, "lesson", "expected 12 catalog words for this lesson");
  for (const name of ["words", "context", "families", "listening", "reading"]) {
    check(["draft", "reviewed"].includes(lesson[name]?.status), `${name}.status`, "expected draft or reviewed");
  }

  function checkWordIds(items, count, path) {
    check(exactCount(items, count), path, `expected ${count} items`);
    const ids = items.map((item) => item?.wordId);
    check(unique(ids) && ids.every((id) => catalog.has(id)), path, "expected distinct vocabulary IDs from this lesson");
  }

  const checkQuestions = (items, count, choices, path) => {
    check(exactCount(items, count), path, `expected ${count} questions`);
    items.forEach((question, i) => {
      const item = `${path}[${i + 1}]`;
      check(isText(question?.prompt) && isText(question.answer), item, "expected a prompt and an answer");
      check(
        exactCount(question.options, choices) && question.options.every(isText),
        item,
        `expected ${choices} choices`,
      );
      const options = question.options.map(normalizeForm);
      check(
        unique(options) && options.includes(normalizeForm(question.answer)),
        item,
        "expected distinct choices containing the answer",
      );
      check(question.wordId === undefined || catalog.has(question.wordId), item, "unknown vocabulary ID");
      check(question.kind === undefined || question.kind === "closest-meaning", item, "unknown question kind");
    });
  };

  const { families, context, listening, reading } = lesson;
  checkWordIds(families.items, 6, "families.items");
  const authoredFamilies = new Map();
  for (const item of families.items) {
    const path = `families.items.${item.wordId}`;
    check(exactCount(item.forms, 3), path, "expected three forms");
    for (const entry of item.forms) {
      check(
        isText(entry?.form) && isText(entry.pos) && isText(entry.sentenceEn) && isText(entry.sentenceVi),
        path,
        "expected form, part of speech and bilingual sentence",
      );
      check(containsForm(entry.sentenceEn, normalizeForm(entry.form)), path, `sentence must use ${entry.form}`);
    }
    check(unique(item.forms.map((entry) => normalizeForm(entry.form))), path, "expected distinct forms");
    authoredFamilies.set(
      item.wordId,
      item.forms.map(({ form, pos }) => ({ text: form, pos })),
    );
  }
  const formsById = new Map();
  for (const [id, word] of catalog) {
    const forms = familyForms({ ...word, family: [...(word.family ?? []), ...(authoredFamilies.get(id) ?? [])] });
    for (const form of word.forms ?? []) forms.add(normalizeForm(form));
    formsById.set(id, forms);
  }

  checkWordIds(lesson.words.items, 12, "words.items");
  const englishExamples = new Set();
  for (const item of lesson.words.items) {
    const path = `words.items.${item.wordId}`;
    check(isText(item.pos), `${path}.pos`, "expected a part of speech");
    check(
      isText(item.definitionEn) && wordCount(item.definitionEn) >= 1 && wordCount(item.definitionEn) <= 8,
      `${path}.definitionEn`,
      "expected one to eight words",
    );
    check(
      isText(item.glossVi) && wordCount(item.glossVi) >= 1 && wordCount(item.glossVi) <= 6,
      `${path}.glossVi`,
      "expected one to six words",
    );
    check(exactCount(item.examples, 2), `${path}.examples`, "expected two bilingual examples");
    const existingExamples = (catalog.get(item.wordId).examples ?? []).map(({ text }) => normalizeForm(text));
    for (const example of item.examples) {
      check(
        isText(example?.en) && isText(example.vi),
        `${path}.examples`,
        "expected an English and Vietnamese sentence",
      );
      const english = normalizeForm(example.en);
      check(
        !englishExamples.has(english) && !existingExamples.includes(english),
        `${path}.examples`,
        "expected original English sentences",
      );
      check(
        [...formsById.get(item.wordId)].some((form) => containsForm(english, form)),
        `${path}.examples`,
        "English sentence must use the target word or form",
      );
      englishExamples.add(english);
    }
    check(
      unique(item.examples.map((example) => normalizeForm(example.vi))),
      `${path}.examples`,
      "expected distinct Vietnamese translations",
    );
  }

  check(
    isText(context.title) && isText(context.passage) && isText(context.vi),
    "context",
    "expected a title and bilingual passage",
  );
  checkPlaceholders(context.passage, 12, "context");
  const contextLength = wordCount(context.passage.replace(blankPattern, " blank "));
  check(contextLength >= 150 && contextLength <= 200, "context", "expected 150–200 words with each blank counted once");
  checkWordIds(context.wordBank, 12, "context.wordBank");
  for (const entry of context.wordBank) {
    check(
      isText(entry.form) && formsById.get(entry.wordId).has(normalizeForm(entry.form)),
      "context.wordBank",
      `invalid form for ${entry.wordId}`,
    );
  }
  check(
    unique(context.wordBank.map((entry) => normalizeForm(entry.form))),
    "context.wordBank",
    "expected distinct forms",
  );

  checkQuestions(families.part5, 6, 4, "families.part5");
  check(
    unique(families.part5.map((question) => question.wordId)) &&
      unique(families.part5.map((question) => normalizeForm(question.answer))),
    "families.part5",
    "expected one question and a distinct answer for each family",
  );
  families.part5.forEach((question, i) => {
    const path = `families.part5[${i + 1}]`;
    const blanks = question.prompt.match(/_{3,}|\{\{[^{}]*\}\}/g);
    check(blanks?.length === 1 && /^(?:_{3,}|\{\{1\}\})$/.test(blanks[0]), path, "expected a single blank");
    check(
      authoredFamilies.has(question.wordId) &&
        question.options.every((option) => formsById.get(question.wordId).has(normalizeForm(option))),
      path,
      "all choices must come from the question’s word family",
    );
  });

  checkQuestions(listening.part2, 2, 3, "listening.part2");
  const dialogue = listening.part3?.dialogue;
  check(
    Array.isArray(dialogue) &&
      dialogue.every((turn) => ["A", "B"].includes(turn?.speaker) && isText(turn.text)) &&
      new Set(dialogue.map((turn) => turn.speaker)).size === 2,
    "listening.part3.dialogue",
    "expected a conversation between speakers A and B",
  );
  checkQuestions(listening.part3?.questions, 3, 4, "listening.part3.questions");
  check(isText(listening.part4?.talk), "listening.part4.talk", "expected a talk script");
  checkQuestions(listening.part4.questions, 3, 4, "listening.part4.questions");

  check(isText(reading.part6?.passage), "reading.part6.passage", "expected a passage");
  checkPlaceholders(reading.part6.passage, 3, "reading.part6", true);
  checkQuestions(reading.part6.blanks, 3, 4, "reading.part6.blanks");
  check(
    isText(reading.part7?.title) && isText(reading.part7.document),
    "reading.part7",
    "expected a title and document",
  );
  checkQuestions(reading.part7.questions, 5, 4, "reading.part7.questions");
  check(
    reading.part7.questions.some((question) => question.kind === "closest-meaning"),
    "reading.part7.questions",
    "expected a closest-meaning question",
  );
  return lesson;
}

/**
 * @param {readonly { answer: string, wordId?: string }[]} questions
 * @param {readonly (string | undefined)[]} inputs
 */
export function scoreLessonAnswers(questions, inputs) {
  let correct = 0;
  const wrongWordIds = new Set();
  questions.forEach(({ answer, wordId }, i) => {
    if (normalizeForm(inputs[i] ?? "") === normalizeForm(answer)) correct++;
    else if (wordId) wrongWordIds.add(wordId);
  });
  return { correct, total: questions.length, wrongWordIds: [...wrongWordIds] };
}
