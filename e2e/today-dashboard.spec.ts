import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";
import { test, expect } from "@playwright/test";
import { openWordLesson } from "./word-lesson";

test("today uses the remaining daily goal, keeps the streak and replaces empty progress", async ({
  page,
}, testInfo) => {
  await page.goto("/progress");
  await expect(page.getByRole("heading", { name: "Chưa có lượt học nào", exact: true })).toBeVisible();
  await expect(page.locator(".exercise-result-card, .activity-chart")).toHaveCount(0);
  await page.goto("/settings");
  await page.getByLabel("Mục tiêu từ mới mỗi ngày", { exact: true }).selectOption("15");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  await waitForSaved(page);
  await expect(page.getByRole("status").filter({ hasText: "Đã lưu tuỳ chọn" })).toBeVisible();
  await page.goto("/");
  await expect(page.locator(".today-workload")).toContainText("còn 15 từ mới");
  await expect(page.locator(".today-side > section")).toHaveCount(2);
  await expect(page.locator(".today-dashboard :is(.daily-word, .today-journey)")).toHaveCount(0);
  await expect(page.locator(".today-streak-value")).toContainText("0");
  await expect(page.locator(".goal-panel, .today-page .stats-grid, .hero-art")).toHaveCount(0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Đoán nghĩa trong câu" })).toBeVisible();
  await openWordLesson(page);
  await page.getByRole("button", { name: "Đã xem, thử nhớ lại", exact: true }).click();
  await page.getByRole("button", { name: "Chưa nhớ, xem đáp án", exact: true }).click();
  await expect(page.locator(".answer-feedback")).toBeVisible();
  await waitForSaved(page);
  await page.goto("/");
  await expect(page.locator(".today-workload")).toContainText("Đang học dở");
  await expect(page.locator(".today-start")).toHaveText("Tiếp tục học");
  await expect(page.locator(".today-streak-value")).toContainText("1");
  await waitForSaved(page);
  await page.reload();
  await expect(page.locator(".today-streak-value")).toContainText("1");
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`today-${theme}.png`), fullPage: true });
  }
  await page.goto("/progress");
  await page.getByText("Xem chi tiết", { exact: false }).click();
  await expect(page.locator(".exercise-result-card")).toHaveCount(1);
  await expect(page.getByText(/^Chưa làm:/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Nhịp học 12 tuần" })).toBeVisible();
});
