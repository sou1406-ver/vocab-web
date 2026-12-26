import assert from "node:assert/strict";
const text = (value, max = 400) => typeof value === "string" && value.trim().length > 0 && value.length <= max;

/** Part 5 questions written for the daily challenge. */
export function validatePart5(items, words) {
  const known = new Set(words.map(({ id }) => id));
  const seen = new Set();
  for (const item of items) {
    const require = (ok, message) => {
      if (!ok) throw new Error(`Part 5 ${item?.id}: ${message}`);
    };
    require(/^\d+-\d+$/.test(item.id) && !seen.has(item.id), "invalid or duplicate ID");
    seen.add(item.id);
    require(known.has(item.wordId), "unknown word");
    require(["draft", "reviewed"].includes(item.status), "invalid status");
    require(text(item.prompt, 200) && item.prompt.match(/_{3,}/g)?.length === 1, "expected one blank");
    require([item.vi, item.why].every((value) => text(value)), "missing translation or explanation");
    require(Array.isArray(item.options) &&
      item.options.length === 4 &&
      item.options.every((option) => text(option, 60)) &&
      new Set(item.options.map((option) => option.trim().toLowerCase())).size === 4 &&
      item.options.includes(item.answer), "expected four different options with the answer");
  }
}

/** VOA's own files of the clip videos, without YouTube, so the printed subtitles can be left out of the picture. */
export function validateDictationFilms(films, clips) {
  const known = new Set(clips.map(({ wordId }) => wordId));
  const seen = new Set();
  for (const { wordId, file } of films) {
    if (!known.has(wordId) || seen.has(wordId)) throw new Error(`Dictation ${wordId}: unknown or duplicate clip`);
    if (!/^https:\/\/voa-video-ns\.akamaized\.net\/pangeavideo\/[\w/-]+\.mp4$/.test(file))
      throw new Error(`Dictation ${wordId}: invalid file`);
    seen.add(wordId);
  }
}

/** Passages of "Thử thách ngày": three words of the book in each, no word in two passages. */
export function validateStories(stories, words) {
  const known = new Map(words.map((word) => [word.id, word]));
  const used = new Set();
  assert(Array.isArray(stories) && stories.length >= 30, "Stories: expected at least one month of passages");
  for (const { title, scene, text, translation, words: targets, status } of stories) {
    const require = (condition, message) => assert(condition, `Story ${title}: ${message}`);
    require([title, scene, text, translation].every((item) => typeof item === "string" && item.trim()), "missing text");
    require(["draft", "reviewed"].includes(status), "unknown status");
    const marks = [...text.matchAll(/\{([^|{}]+)\|([^|{}]+)\}/g)];
    require(marks.length === 3 && targets.length === 3, "expected three words");
    const plain = text.replace(/\{[^|{}]+\|([^|{}]+)\}/g, "$1");
    require(!/[{}|]|_{3,}/.test(plain), "broken mark");
    require(plain.split(/\s+/).length <= 70, "too long for one sitting");
    marks.forEach(([, id, form], index) => {
      const { wordId, why } = targets[index];
      require(wordId === id && known.has(id), `${id} is not listed in reading order`);
      require(!known.get(id).lexeme, `${id} is split by sense, which passages do not support`);
      require(typeof why === "string" && why.trim(), `${id} has no explanation`);
      require(!used.has(id), `${id} is already in another passage`);
      require(plain.split(form).length === 2, `${form} must appear once`);
      used.add(id);
    });
  }
}
