import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { beginSession } from "../src/domain/learning";
import type { Catalog, Snapshot } from "../src/domain/types";
import { readSnapshot } from "./speech-mock";

const catalog = JSON.parse(
  readFileSync(new URL("../src/content/books/toeic-600/catalog.json", import.meta.url), "utf8"),
) as Catalog;

export function writeGuest(page: Page, snapshot: Snapshot) {
  return page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("vocab-learn-v2", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("snapshots", "readwrite");
          tx.objectStore("snapshots").put(value, "guest");
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    snapshot,
  );
}

/**
 * Opens a lesson saved before the guess-and-flashcard flow: one card, then one question, word by word.
 * Learners can still have one waiting, and it reaches the shared question screens in the fewest steps.
 */
export async function openWordLesson(
  page: Page,
  { lesson = 1, count = 10, wordIds }: { lesson?: number; count?: number; wordIds?: string[] } = {},
) {
  await page.goto("/settings");
  // Saving once creates the guest record.
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Đã lưu tuỳ chọn" })).toBeVisible();
  const data = await readSnapshot(page);
  const words = catalog.words
    .filter((word) => (wordIds ? wordIds.includes(word.id) : word.lesson === lesson))
    .slice(0, count);
  const next = beginSession({ ...data, session: null }, catalog, words, "learn", "Bài đang học", crypto.randomUUID());
  await writeGuest(page, { ...next, revision: data.revision + 1 });
  await page.goto("/study");
  await expect(page.getByRole("heading", { name: "Làm quen với từ này" })).toBeVisible({ timeout: 20_000 });
}
