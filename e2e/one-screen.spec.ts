import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { scanAccessibility } from "./app-ready";

test("the short pages fit one laptop screen", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "laptop layout");
  await page.setViewportSize({ width: 1536, height: 730 });
  for (const path of ["/", "/lessons", "/knowledge", "/progress", "/leaderboard", "/settings"]) {
    await page.goto(path);
    await expect(page.locator(".one-screen h1")).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight), { message: path })
      .toBeLessThanOrEqual(0);
  }
});

test("all lessons are one click away, grouped by topic", async ({ page }) => {
  await page.goto("/lessons");
  await expect(page.locator(".topic-range").first()).toHaveText("Bài 1–5");
  await page.getByRole("button", { name: "Cả 50 bài", exact: true }).click();
  await expect(page.locator(".all-lessons a")).toHaveCount(50);
  expect((await scanAccessibility(page)).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("link", { name: /^42/ }).click();
  await expect(page).toHaveURL(/\/lessons\/42$/);
});

test("display options apply at once and stay; words export as a table", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Hiển thị & âm thanh", exact: true }).click();
  await page.getByLabel("Cỡ chữ", { exact: true }).selectOption("large");
  await page.getByLabel("Giảm chuyển động").check();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-text", "large");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "calm");
  await expect(page.locator("main")).toHaveCSS("zoom", "1.1");
  await page.getByRole("button", { name: "Sao lưu", exact: true }).click();
  await page.getByLabel("Chọn từ", { exact: true }).selectOption("all");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Bảng Excel (CSV)" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("abide by");
});
