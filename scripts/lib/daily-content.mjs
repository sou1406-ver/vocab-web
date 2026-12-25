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
