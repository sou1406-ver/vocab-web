export interface BookLookupEntry {
  text: string;
  pos: string[];
  count: number;
  lessons: number[];
  forms: string[];
  note?: string;
}

export const bookLookupKey = (value: string) => value.trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ");

export function matchesBookForm(entry: BookLookupEntry, query: string) {
  return entry.forms.includes(bookLookupKey(query));
}

export function findBookEntries(
  entries: readonly BookLookupEntry[],
  query: string,
  catalogWords: ReadonlySet<string>,
  limit = 12,
) {
  const search = bookLookupKey(query);
  if (!search) return [];
  const catalog = new Set([...catalogWords].map(bookLookupKey));
  return entries
    .flatMap((entry) => {
      if (catalog.has(entry.text)) return [];
      const rank =
        entry.text === search
          ? 0
          : entry.forms.includes(search)
            ? 1
            : entry.text.startsWith(search)
              ? 2
              : entry.text.includes(search)
                ? 3
                : -1;
      return rank < 0 ? [] : [{ entry, rank }];
    })
    .sort((a, b) => a.rank - b.rank || b.entry.count - a.entry.count || a.entry.text.localeCompare(b.entry.text))
    .slice(0, limit)
    .map(({ entry }) => entry);
}
