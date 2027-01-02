/** @param {import("../../src/domain/types").Word} word
 * @returns {import("../../src/domain/types").Word[]} */
export function learningItems(word) {
  if (!word.lexeme || !word.learningItems) return [word];
  return word.learningItems.flatMap((item) => {
    const sense = word.lexeme.senses.find((s) => s.id === item.senseId && s.status === "reviewed");
    return sense
      ? [
          {
            ...word,
            ...sense,
            id: item.id,
            text: word.text,
            senseId: sense.id,
            groupWordId: word.groupWordId ?? word.id,
          },
        ]
      : [];
  });
}

/* Meanings that are only introduced on the word card: no round teaches them and no count waits for them.
   Every other learning item is a common meaning in TOEIC and is learned in full. IDs never leave the catalog,
   so a meaning someone already studied keeps its progress and its reviews. */
const introduced = new Set([
  "toeic-600:establish-1:confirm",
  "toeic-600:establish-1:build",
  "toeic-600:address-4:location",
  "toeic-600:charge-19:battery",
  "toeic-600:discount-19:reduce-price",
  "toeic-600:estimate-19:approximation",
  "toeic-600:impose-19:inconvenience",
  "toeic-600:mistake-19:confuse",
  "toeic-600:order-19:command",
  "toeic-600:order-19:arrangement",
  "toeic-600:balance-21:reconcile",
  "toeic-600:balance-21:stability",
  "toeic-600:return-23:go-back",
  "toeic-600:file-24:organize",
]);

/** @param {Pick<import("../../src/domain/types").Word, "id" | "learningItems">} word
 * @returns {string[]} */
export const coreItemIds = (word) =>
  word.learningItems?.map(({ id }) => id).filter((id) => !introduced.has(id)) ?? [word.id];

/** @param {import("../../src/domain/types").Word} word
 * @returns {import("../../src/domain/types").Word[]} */
export function coreItems(word) {
  const ids = coreItemIds(word);
  const items = learningItems(word);
  return items.length > 1 ? items.filter(({ id }) => ids.includes(id)) : items;
}
