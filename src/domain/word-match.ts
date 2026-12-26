export function singleWordMatch(sentence: string, target: string): { start: number; end: number } | null {
  if (!target.trim()) return null;
  const escaped = target.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...sentence.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "giu"))];
  return matches.length === 1 ? { start: matches[0].index!, end: matches[0].index! + matches[0][0].length } : null;
}

/** The word once in a regular inflected form: "abided by", "policies", "planning". The word itself does not count. */
export function inflectedWordMatch(sentence: string, target: string, pos: string) {
  const [head, ...rest] = target.trim().split(" ");
  const verb = /^v/i.test(pos);
  if ((!verb && !/^n/i.test(pos)) || !/^\p{L}{3,}$/u.test(head) || (!verb && rest.length)) return null;
  const forms = [`${head}s`, `${head}es`];
  if (head.endsWith("y")) forms.push(`${head.slice(0, -1)}ies`);
  if (verb) {
    const stem = head.endsWith("e") ? head.slice(0, -1) : head;
    forms.push(`${stem}ed`, `${stem}ing`, `${head}${head.at(-1)}ed`, `${head}${head.at(-1)}ing`);
    if (head.endsWith("y")) forms.push(`${head.slice(0, -1)}ied`);
  }
  const found = forms.flatMap((form) => singleWordMatch(sentence, [form, ...rest].join(" ")) ?? []);
  return found.length === 1 ? found[0] : null;
}
