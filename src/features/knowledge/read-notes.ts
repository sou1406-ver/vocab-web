const KEY = "vocab:read-notes";
const CHANGED = "vocab-read-notes";

/** Notes read to the end on this device, as one comma-separated string so it can be compared cheaply. */
export function readNotes() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function markNoteRead(slug: string) {
  const read = readNotes().split(",").filter(Boolean);
  if (read.includes(slug)) return;
  try {
    localStorage.setItem(KEY, [...read, slug].join(","));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Without storage the mark is simply not kept.
  }
}

export function subscribeReadNotes(changed: () => void) {
  window.addEventListener("storage", changed);
  window.addEventListener(CHANGED, changed);
  return () => {
    window.removeEventListener("storage", changed);
    window.removeEventListener(CHANGED, changed);
  };
}
