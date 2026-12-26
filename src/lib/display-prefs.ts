/* Device-only display choices. They stay out of the synced snapshot: a phone and a laptop want different text sizes. */
export const textSizes = ["normal", "large", "larger"] as const;
export interface DisplayPrefs {
  text: (typeof textSizes)[number];
  calm: boolean;
}
const KEY = "vocab-display";
export const defaultDisplay: DisplayPrefs = { text: "normal", calm: false };

export function getDisplayPrefs(): DisplayPrefs {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<DisplayPrefs> | null;
    return { text: textSizes.find((size) => size === saved?.text) ?? "normal", calm: saved?.calm === true };
  } catch {
    return defaultDisplay;
  }
}
export function applyDisplayPrefs({ text, calm }: DisplayPrefs) {
  document.documentElement.dataset.text = text;
  document.documentElement.dataset.motion = calm ? "calm" : "full";
}
export function saveDisplayPrefs(prefs: DisplayPrefs) {
  applyDisplayPrefs(prefs);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Still applied until the page closes.
  }
}
