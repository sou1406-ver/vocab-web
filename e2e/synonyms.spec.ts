import { scanAccessibility, waitForResult, waitForSaved } from "./app-ready";
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Catalog, Snapshot, SynonymQuestion } from "../src/domain/types";

const catalog = JSON.parse(
  readFileSync(new URL("../src/content/books/toeic-600/catalog.json", import.meta.url), "utf8"),
) as Catalog;
const lesson = [...catalog.lessons].sort(
  (a, b) =>
    catalog.words.filter((w) => w.lesson === b.id && w.antonyms.length).length -
    catalog.words.filter((w) => w.lesson === a.id && w.antonyms.length).length,
)[0];
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const option = (page: Page, text: string) =>
  page.getByRole("button", { name: new RegExp(`^[A-D]\\s*${escape(text)}$`) });
async function readSnapshot(page: Page) {
  await waitForSaved(page);
  return page.evaluate(
    () =>
      new Promise<Snapshot>((resolve, reject) => {
        const open = indexedDB.open("vocab-learn-v2", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("snapshots", "readonly");
          const read = tx.objectStore("snapshots").get("guest");
          read.onerror = () => reject(read.error);
          read.onsuccess = () => resolve(read.result);
          tx.oncomplete = () => db.close();
        };
      }),
  );
}
test("gives an easy word, asks for the lesson word and keeps the question on retry", async ({ page }) => {
  await page.goto(`/books/toeic-600/lessons/${lesson.id}`);
  await expect(page.getByRole("button", { name: "Gần nghĩa trong câu", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Đồng nghĩa", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Từ nào cùng nghĩa với cụm này?" })).toBeVisible();
  await expect(page.locator(".answer-option")).toHaveCount(4);
  const [question] = (await readSnapshot(page)).session!.questions as SynonymQuestion[];
  const word = catalog.words.find(({ id }) => id === question.wordId)!;
  expect(question.answer).toBe(word.text);
  await expect(page.locator(".question-prompt p")).toHaveText(question.prompt);
  expect((await scanAccessibility(page)).violations).toEqual([]);
  await option(page, question.options.find((value) => value !== question.answer)!).click();
  await expect(page.locator(".answer-feedback")).toContainText(word.meaning);
  expect((await readSnapshot(page)).events.at(-1)).toMatchObject({
    questionKind: "synonym-choice",
    direction: "synonym",
    correct: false,
    mode: "practice",
  });
  await page.getByRole("button", { name: "Kết thúc tại đây" }).click();
  await waitForResult(page);
  await page.getByRole("button", { name: "Luyện lại từ vừa sai" }).click();
  await expect(page.locator(".question-prompt p")).toHaveText(question.prompt);
  await waitForSaved(page);
  await page.reload();
  await option(page, question.answer).click();
  await expect(page.getByText("Chính xác. Bạn nhớ rồi!")).toBeVisible();
});
