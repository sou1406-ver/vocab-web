import { scanAccessibility, waitForResult, waitForSaved } from "./app-ready";
import { test, expect } from "@playwright/test";

const article = "/knowledge/reading-at-work";

test("pending Firebase authentication leaves public reading and guest learning usable", async ({ page }) => {
  await page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB);
    indexedDB.open = ((name: string, version?: number) =>
      name.startsWith("firebase")
        ? (new EventTarget() as IDBOpenDBRequest)
        : version === undefined
          ? open(name)
          : open(name, version)) as typeof indexedDB.open;
  });
  await page.goto(article);
  await expect(page.getByRole("heading", { name: "Đọc một thỏa thuận công việc" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Làm quen với từ này" })).toBeVisible();
});
test("retry reopens local storage after a temporary opening failure clears", async ({ page }) => {
  await page.addInitScript(() => {
    const actual = window.indexedDB;
    let attempts = 0;
    Object.defineProperty(window, "indexedDB", {
      get() {
        if (++attempts === 1) throw new Error("Tạm thời chưa mở được dữ liệu.");
        return actual;
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hôm nay, học một chút", exact: true })).toBeVisible();
});

test("public article has server HTML with JavaScript disabled", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:5174" + article);
  await expect(page.getByRole("heading", { name: "Đọc một thỏa thuận công việc" })).toBeVisible();
  await expect(page.locator("article")).toContainText("resolved");
  const examples = page.locator(".reading-body blockquote");
  await expect(examples).toHaveCount(3);
  await expect(examples.locator("p")).toHaveCount(3);
  await expect(page.locator(".vocabulary-term p")).toHaveCount(0);
  await expect(page).toHaveTitle(/Đọc một thỏa thuận công việc/);
  await context.close();
});

test("read, inspect inflection/phrase, save, learn and return to reading", async ({ page }) => {
  await page.goto(article);
  const term = page.getByRole("button", { name: "Tra resolved", exact: true });
  await term.scrollIntoViewIfNeeded();
  await term.click();
  const dialog = page.getByRole("dialog", { name: "Chi tiết từ" });
  await expect(dialog.getByRole("heading", { name: "resolve", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Lưu vào bộ cá nhân", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Bỏ lưu từ", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(term).toBeFocused();
  const position = await page.evaluate(() => window.scrollY);
  expect(position).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Tra abide by", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "abide by", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Xem từ đã lưu", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => Number(sessionStorage.getItem("vocab:reading:reading-at-work:1"))))
    .toBeGreaterThan(0);
  await expect(page.locator(".library-row-open").filter({ hasText: /^resolve/ })).toBeVisible();
  await page.getByRole("button", { name: "Học từ đã lưu", exact: true }).click();
  await page.getByRole("button", { name: "Đã xem, thử nhớ lại" }).click();
  await page.getByRole("button", { name: "Chưa nhớ, xem đáp án" }).click();
  await page.getByRole("button", { name: "Xem kết quả", exact: true }).click();
  await waitForResult(page);
  await expect(page.getByRole("link", { name: "Quay lại bài đang đọc", exact: true })).toBeVisible();
  await waitForSaved(page);
  await page.reload();
  await page.getByRole("link", { name: "Quay lại bài đang đọc", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Đọc một thỏa thuận công việc" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("lookup/save do not count as learning, accessible dialog and blocked local storage", async ({ page }) => {
  await page.goto(article);
  await page.getByRole("button", { name: "Tra agreement", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Chi tiết từ" });
  await dialog.getByRole("button", { name: "Lưu vào bộ cá nhân", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Bỏ lưu từ", exact: true })).toBeVisible();
  await waitForSaved(page);
  const result = await scanAccessibility(page);
  expect(result.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.goto("/");
  await expect(page.locator(".today-workload")).toContainText("10 từ mới");
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("Không mở được dữ liệu trên máy.");
      },
    });
  });
  await page.goto(article);
  await expect(page.getByRole("heading", { name: "Đọc một thỏa thuận công việc" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Không mở được dữ liệu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tra agreement", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Tra agreement", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Lưu vào bộ cá nhân", exact: true })).toBeDisabled();
});

test("a short reading: look up a word, read the translation, answer the questions, learn its lesson", async ({
  page,
}) => {
  await page.goto("/knowledge");
  await expect(page.getByRole("list", { name: "TOEIC", exact: true }).getByRole("listitem")).toHaveCount(20);
  await page.getByRole("link", { name: /^Chuyến bay đi Osaka bị hoãn/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Chuyến bay đi Osaka bị hoãn" })).toBeVisible();
  await page.getByText("Xem bản dịch").first().click();
  await expect(page.locator(".article-paragraph details[open] p")).toBeVisible();
  await page.getByRole("button", { name: "Tra delayed", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Chi tiết từ" })).toBeVisible();
  await page.keyboard.press("Escape");
  const quiz = page.getByRole("region", { name: "Thử hiểu bài" });
  await expect(quiz).toContainText("Câu 1/3");
  for (const next of ["Câu tiếp", "Câu tiếp", "Xem kết quả"]) {
    await quiz.locator(".answer-option").first().click();
    await expect(quiz.locator(".correct-option")).toHaveCount(1);
    await expect(quiz.getByRole("status")).not.toBeEmpty();
    await quiz.getByRole("button", { name: next, exact: true }).click();
  }
  await expect(quiz).toContainText(/Bạn đúng \d\/3 câu/);
  expect((await scanAccessibility(page)).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("link", { name: /^Học Bài \d+$/ }).click();
  await expect(page).toHaveURL(/\/books\/toeic-600\/lessons\/\d+$/);
});

test("grammar notes: two levels, tables and mistakes fit the page", async ({ page }) => {
  await page.goto("/knowledge");
  await page.getByRole("button", { name: "Ngữ pháp", exact: true }).click();
  await expect(page.getByRole("region", { name: "Nền tảng" }).getByRole("link")).not.toHaveCount(0);
  await page
    .getByRole("region", { name: "TOEIC Part 5" })
    .getByRole("link", { name: /^Đại từ/ })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: /^Đại từ/ })).toBeVisible();
  await expect(page.locator(".grammar-table").first()).toBeVisible();
  await expect(page.locator("article")).not.toContainText("**");
  await expect(page.locator("article")).not.toContainText("[[");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect((await scanAccessibility(page)).violations.map((v) => v.id)).toEqual([]);
});

test("an easy reading opens a beginner word and leads to its beginner lesson", async ({ page }) => {
  await page.goto("/knowledge");
  await expect(page.getByRole("list", { name: "Nền tảng: ngắn, dễ" }).getByRole("listitem")).toHaveCount(10);
  expect((await scanAccessibility(page)).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("link", { name: /^Xin chào, mình là Nam/ }).click();
  await expect(page.getByText("Bài đọc nền tảng")).toBeVisible();
  await page.getByRole("button", { name: "Tra teacher", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Chi tiết từ" });
  await expect(dialog.getByRole("heading", { name: "teacher", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Học Bài 1", exact: true }).click();
  await expect(page).toHaveURL(/\/books\/mat-goc\/lessons\/1$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
