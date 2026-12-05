import { expect, test } from "@playwright/test";
import { scanAccessibility, setTheme } from "./app-ready";
import { readSnapshot } from "./speech-mock";

test("lookup loads on demand and keeps extra terms out of study progress", async ({ page }, info) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/book-lookup/")) requests.push(request.url());
  });
  await page.goto("/library");
  const search = page.getByRole("searchbox", { name: "Tìm từ hoặc nghĩa" });
  await expect(search).toBeVisible();
  expect(requests).toHaveLength(0);
  await search.fill("cancelled");
  const extra = page.getByRole("region", { name: "Từ gặp trong sách" });
  await expect(extra.getByText("cancel", { exact: true })).toBeVisible();
  await expect(extra.getByText("24 lần trong sách")).toBeVisible();
  await expect(extra.getByRole("button")).toHaveCount(0);
  expect(requests).toHaveLength(1);

  await page.setViewportSize({ width: info.project.name === "desktop" ? 1440 : 390, height: 900 });
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`book-lookup-${theme}.png`) });
  }
  await search.fill("beneficiary");
  await expect(extra.getByText("beneficiary", { exact: true })).toBeVisible();
  await expect(extra.getByText("chỉ ở tapescript/word review", { exact: true })).toBeVisible();
  await search.fill("provisions");
  await page.getByRole("button", { name: /^provision / }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Trong sách TOEIC" })).toBeVisible();
  await expect(dialog.getByText("14 lần xuất hiện · 2 bài")).toBeVisible();
  expect((await readSnapshot(page)).events).toEqual([]);
});
