const require = (ok, message) => {
  if (!ok) throw new Error(`Passage: ${message}`);
};
const text = (value, max = 2000) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const array = (value, min, max) => Array.isArray(value) && value.length >= min && value.length <= max;
const contains = (body, form) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(body);
export function validatePassage(passage, words) {
  const p = passage;
  require(p && typeof p === "object", "expected an object");
  require(p.bookId === "toeic-600" &&
    Number.isInteger(p.lessonId) &&
    p.id === `context:${p.bookId}:${p.lessonId}`, "invalid book, lesson or ID");
  require(text(p.version, 80) &&
    text(p.title, 200) &&
    ["draft", "reviewed"].includes(p.status), "invalid version, title or status");
  require(text(p.text) &&
    p.text.trim().split(/\s+/).length >= 60 &&
    p.text.trim().split(/\s+/).length <= 100, "email/notice must contain 60–100 words");
  require(text(p.listening?.script), "missing listening script");
  require(array(p.targets, 4, 6), "expected 4–6 target words");
  const ids = new Set();
  for (const target of p.targets) {
    const word = words.find((item) => item.id === target.wordId && item.lesson === p.lessonId);
    require(word && !ids.has(target.wordId), `unknown or duplicate target ${target.wordId}`);
    ids.add(target.wordId);
    require(array(target.forms, 1, 12) && target.forms.every((form) => text(form, 120)), "invalid target forms");
    require(target.forms.some((form) => contains(p.text, form)) &&
      target.forms.some((form) =>
        contains(p.listening.script, form),
      ), `target absent from reading/listening: ${target.wordId}`);
    require(!word.lexeme ||
      word.learningItems?.some((item) => item.senseId === target.senseId), `sense is not taught: ${target.wordId}`);
    require(array(target.models, 2, 2) &&
      target.models.every(
        (model) => text(model, 500) && target.forms.some((form) => contains(model, form)),
      ), "expected two models using target");
  }
  const questionIds = new Set();
  const question = (q, choices) => {
    require(q &&
      text(q.id, 200) &&
      !questionIds.has(q.id) &&
      text(q.prompt) &&
      text(q.answer, 200), "invalid or duplicate question");
    questionIds.add(q.id);
    if (q.wordId) require(ids.has(q.wordId), `question uses unknown target ${q.wordId}`);
    if (choices || q.options?.length)
      require(array(q.options, 2, 4) &&
        q.options.every((option) => text(option, 200)) &&
        q.options.includes(q.answer) &&
        new Set(q.options).size === q.options.length, "invalid choices");
  };
  require(array(p.questions, 2, 2) &&
    array(p.listening.questions, 2, 2) &&
    array(p.responses, 3, 3), "expected two reading, two listening and three response questions");
  p.questions.forEach((q) => question(q, true));
  p.listening.questions.forEach((q) => question(q, true));
  p.responses.forEach((q) => {
    question(q, true);
    require(ids.has(q.wordId), "response needs target");
  });
  require(array(p.clozes, 4, 6) && array(p.collocations, 1, 6), "missing clozes or collocations");
  p.clozes.forEach((q) => {
    question(q, false);
    const target = p.targets.find((item) => item.wordId === q.wordId);
    require(target &&
      target.forms.includes(q.answer) &&
      q.prompt.match(/_{3,}/g)?.length === 1 &&
      q.prompt.replace(/_{3,}/, q.answer) === p.text, "cloze must replace one target form in the original email");
  });
  p.collocations.forEach((q) => {
    question(q, false);
    const target = p.targets.find((item) => item.wordId === q.wordId);
    const word = words.find((item) => item.id === q.wordId);
    const sense = word?.lexeme?.senses.find((item) => item.id === target?.senseId);
    require(sense?.patterns.includes(q.pattern) &&
      q.prompt.replace(/_{3,}/, q.answer) === q.pattern, "collocation must come from a taught sense pattern");
  });
  return p;
}
