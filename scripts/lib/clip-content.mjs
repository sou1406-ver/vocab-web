const text = (value, max = 400) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const pattern = (form) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu");

function check(items, words, name, validate) {
  const known = new Map(words.map((word) => [word.id, word]));
  const seen = new Set();
  for (const item of items) {
    const require = (ok, message) => {
      if (!ok) throw new Error(`${name} ${item?.wordId}: ${message}`);
    };
    require(known.has(item.wordId), "unknown word");
    require(!seen.has(item.wordId), "duplicate word");
    require(["draft", "reviewed"].includes(item.status), "invalid status");
    seen.add(item.wordId);
    validate(item, known.get(item.wordId), require);
  }
}

/** Film moments shown in the guess step. Only a YouTube ID and two times are stored, never the video. */
export function validateClips(clips, words) {
  check(clips, words, "Clip", (clip, _word, require) => {
    require(/^[\w-]{11}$/.test(clip.video), "invalid YouTube ID");
    require(clip.start >= 0 && clip.end - clip.start >= 2 && clip.end - clip.start <= 20, "expected a 2–20 second cut");
    require([clip.scene, clip.clue, clip.source, clip.line?.en, clip.line?.vi].every((value) =>
      text(value),
    ), "missing text");
    require(text(clip.form, 80) &&
      [...clip.line.en.matchAll(pattern(clip.form))].length === 1, "the form must appear exactly once in the line");
  });
}

/** Situations and samples for the learner's own sentences. */
export function validateWriting(prompts, words, formsOf) {
  check(prompts, words, "Writing", (item, word, require) => {
    require(text(item.prompt, 160), "missing prompt");
    const forms = [...formsOf(word)];
    require(Array.isArray(item.models) &&
      item.models.length === 2 &&
      item.models.every(
        (model) => text(model, 200) && forms.some((form) => pattern(form).test(model)),
      ), "expected two samples using the word");
  });
}

/** Sentences first met in a review. `seen` lists every sentence the learner may already know. */
export function validateReviewSentences(items, words, seen) {
  const known = new Set(seen.map((sentence) => sentence.trim().toLowerCase()));
  check(items, words, "Review", (item, word, require) => {
    require(!word.lexeme, "words split by sense are not supported yet");
    require(Array.isArray(item.sentences) && item.sentences.length >= 2, "expected at least two sentences");
    for (const { en, vi } of item.sentences) {
      require(text(en, 200) && text(vi, 200) && !/_{3,}/.test(en), "missing sentence or translation");
      require([...en.matchAll(pattern(word.text))].length === 1, "the word must appear exactly once");
      require(!known.has(en.trim().toLowerCase()), `sentence already used: ${en}`);
      known.add(en.trim().toLowerCase());
    }
  });
}
