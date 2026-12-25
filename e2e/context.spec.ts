import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Passage } from "../src/data/passages";
import { mockSpeech, readSnapshot, speechLog } from "./speech-mock";
import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";

const pilot1 = JSON.parse(
  readFileSync(new URL("../content/books/toeic-600/passages/1.json", import.meta.url), "utf8"),
) as Passage;
const pilot19 = JSON.parse(
  readFileSync(new URL("../content/books/toeic-600/passages/19.json", import.meta.url), "utf8"),
) as Passage;
async function publishFixture(page: Page, passage: Passage) {
  await page.addInitScript((passage) => {
    localStorage.setItem(
      "vocab:content-edits:v1",
      JSON.stringify({
        at: Date.now(),
        edits: [
          {
            id: `exercise~toeic-600~${passage.id}`,
            kind: "exercise",
            bookId: "toeic-600",
            target: passage.id,
            lessonId: passage.lessonId,
            data: { ...passage, status: "reviewed" },
            hidden: false,
            updatedAt: 1,
          },
        ],
      }),
    );
  }, passage);
}
test("draft passages stay out of learner screens and preserve the old learning flow", async ({ page }) => {
  await page.goto("/books/toeic-600/lessons/1");
  await expect(page.getByRole("button", { name: "Luyện trong ngữ cảnh", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Học 5 từ tiếp theo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Làm quen với từ này", exact: true })).toBeVisible();
  expect((await readSnapshot(page)).session!.contextPrelude).toBeUndefined();
});
test("reviewed learning follows reading, cards, typing and email cloze with persistent evidence", async ({
  page,
}, info) => {
  await publishFixture(page, pilot1);
  await mockSpeech(page);
  await page.goto("/books/toeic-600/lessons/1");
  await page.getByRole("button", { name: "Học 5 từ tiếp theo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Đọc đoạn trước khi học", exact: true })).toBeVisible();
  await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1440, height: 1000 });
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`context-reading-${theme}.png`), fullPage: true });
  }
  await page.getByRole("button", { name: "agreement", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Chi tiết từ", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Đọc đoạn trước khi học", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đã đọc, học từ", exact: true }).click();
  for (let i = 0; i < 5; i++) {
    await expect(page.getByRole("heading", { name: "Làm quen với từ này", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Đã xem, thử nhớ lại", exact: true }).click();
    const state = await readSnapshot(page),
      q = state.session!.questions[i];
    expect(q.kind).toBe("recall");
    await page.getByRole("textbox", { name: "Đáp án của bạn", exact: true }).fill(q.answer as string);
    await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    await page.getByRole("button", { name: "Từ tiếp theo", exact: true }).click();
  }
  await expect(page.getByRole("heading", { name: "Điền từ vào email", exact: true })).toBeVisible();
  const before = await readSnapshot(page),
    q = before.session!.questions[5];
  await page.getByRole("textbox", { name: "Đáp án của bạn", exact: true }).fill(q.answer as string);
  await page.getByRole("textbox", { name: "Đáp án của bạn", exact: true }).press("Enter");
  await expect(page.locator(".context-feedback")).toContainText("Đúng");
  const after = await readSnapshot(page);
  expect(after.progress).toEqual(before.progress);
  expect(after.events.at(-1)).toMatchObject({
    id: `${after.session!.id}:5`,
    scoringVersion: 7,
    mode: "practice",
    contextEvidence: { type: "recall-in-context" },
  });
  await page.reload();
  expect((await readSnapshot(page)).events).toEqual(after.events);
});
test("all context formats work with listening fallback and saved self assessment", async ({ page }, info) => {
  await publishFixture(page, pilot19);
  await mockSpeech(page, "none");
  await page.goto("/books/toeic-600/lessons/19");
  await page.getByRole("button", { name: "Luyện trong ngữ cảnh", exact: true }).click();
  const initial = await readSnapshot(page),
    seen = new Set<string>();
  for (let i = 0; i < initial.session!.questions.length; i++) {
    const state = await readSnapshot(page),
      q = state.session!.questions[i];
    seen.add(q.kind);
    if (q.kind === "listen-question") {
      await expect(page.getByText("Thiết bị chưa có giọng tiếng Anh. Bạn có thể đọc bản chữ.")).toBeVisible();
    }
    if (q.kind === "write-sentence") {
      await page
        .getByRole("textbox", { name: "Câu của bạn", exact: true })
        .fill(`I used the word ${q.answer} in my report.`);
      await page.getByRole("button", { name: "Xem câu mẫu", exact: true }).click();
      await expect(page.locator(".context-models li")).toHaveCount(2);
      if (!seen.has("writing-screenshot")) {
        seen.add("writing-screenshot");
        expect((await scanAccessibility(page)).violations).toEqual([]);
        await page.screenshot({ path: info.outputPath("context-writing.png"), fullPage: true });
      }
      await page.getByRole("button", { name: "Tạm ổn", exact: true }).click();
    } else if (q.options?.length) {
      expect(
        await page.locator(".answer-option").evaluateAll((nodes) =>
          nodes.every((node) => {
            const button = node.getBoundingClientRect(),
              text = node.querySelector("span[lang]")!.getBoundingClientRect();
            return (
              text.width >= button.width - 110 && text.bottom <= button.bottom + 1 && text.right <= button.right + 1
            );
          }),
        ),
      ).toBe(true);
      await page
        .locator(".answer-option")
        .filter({ has: page.getByText(q.answer as string, { exact: true }) })
        .click();
    } else {
      await page.getByRole("textbox", { name: "Đáp án của bạn", exact: true }).fill(q.answer as string);
      await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    }
    await expect(page.locator(".context-feedback")).toBeVisible();
    await waitForSaved(page);
    expect((await readSnapshot(page)).progress).toEqual(initial.progress);
    await page.getByRole("button", { name: "Tiếp theo", exact: true }).click();
  }
  expect(seen.size).toBe(7); // Six formats and the one screenshot marker.
  await page.goto("/progress");
  await page.getByText("Xem chi tiết", { exact: false }).click();
  await expect(page.getByRole("heading", { name: "Câu bạn đã viết", exact: true })).toBeVisible();
  await page.reload();
  const result = await readSnapshot(page);
  expect(result.progress).toEqual(initial.progress);
  expect(result.events.filter((e) => e.contextEvidence?.type === "self-written")).toHaveLength(5);
});
test("context listening speaks the script when an English voice is available", async ({ page }) => {
  await publishFixture(page, pilot19);
  await mockSpeech(page);
  await page.goto("/books/toeic-600/lessons/19");
  await page.getByRole("button", { name: "Luyện trong ngữ cảnh", exact: true }).click();
  // Skip through answered supplementary items using the real UI until the listening questions.
  for (;;) {
    const state = await readSnapshot(page),
      q = state.session!.questions[state.session!.index];
    if (q.kind === "listen-question") break;
    if (q.options?.length)
      await page
        .locator(".answer-option")
        .filter({ has: page.getByText(q.answer as string, { exact: true }) })
        .click();
    else {
      await page.getByRole("textbox", { name: "Đáp án của bạn", exact: true }).fill(q.answer as string);
      await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    }
    await page.getByRole("button", { name: "Tiếp theo", exact: true }).click();
  }
  await page.getByRole("button", { name: /^Nghe đoạn/ }).click();
  expect((await speechLog(page)).at(-1)?.text).toBe(pilot19.listening.script);
});
test("due words at box four keep mandatory skill questions before extra passage encounters", async ({ page }) => {
  await publishFixture(page, pilot19);
  await page.goto("/settings");
  await waitForSaved(page);
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  await waitForSaved(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("vocab-learn-v2", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction("snapshots", "readwrite"),
            store = tx.objectStore("snapshots"),
            request = store.get("guest");
          request.onsuccess = () => {
            const state = request.result,
              at = Date.now();
            state.progress["customer-19"] = {
              startedAt: at - 86400000,
              startedDay: "2026-12-01",
              tested: true,
              box: 4,
              dueAt: at - 1000,
              correct: 3,
              incorrect: 0,
              policyVersion: 1,
            };
            store.put(state, "guest");
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.goto("/");
  await page.reload();
  await expect(page.locator(".today-start")).toHaveText("Học từ mới (10)");
  await page.getByRole("button", { name: "Ôn trước (1)", exact: true }).click();
  const state = await readSnapshot(page),
    questions = state.session!.questions;
  expect(state.session!.mode).toBe("review");
  expect(questions[0].wordId).toBe("customer-19");
  expect(["meaning", "word-choice", "cloze", "recall"]).toContain(questions[0].kind);
  expect(questions.slice(-2).every((q) => q.kind === "passage-question")).toBe(true);
  expect(state.progress["customer-19"].box).toBe(4);
});
