import { test, expect } from "@playwright/test";
import { waitForVisualReady } from "./app-ready";

test("Today, Lessons and Progress use the same Vietnamese heading styles", async ({ page }) => {
  for (const [path, title] of [
    ["/", "Hôm nay bạn muốn học kiểu nào?"],
    ["/lessons", "Bài học"],
    ["/progress", "Tiến độ"],
  ]) {
    await page.goto(path);
    await waitForVisualReady(page);
    const heading = page.getByRole("heading", { name: title, level: 1, exact: true });
    await expect(heading).toHaveCSS("font-family", /Be Vietnam Pro/);
    if (path === "/") {
      await expect(page.getByRole("heading", { name: "Học theo bài", exact: true })).toHaveCSS(
        "font-family",
        /Be Vietnam Pro/,
      );
    }
    await expect(page.locator("main .eyebrow, main .hero-label, main h1 .heading-dot")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
