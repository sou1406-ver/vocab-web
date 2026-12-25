import { expect, test } from "@playwright/test";
import { scanAccessibility, setTheme } from "./app-ready";
import { readSnapshot } from "./speech-mock";

test("dictionary opens from a book word and from search without touching progress", async ({ page }, info) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/dictionary/")) requests.push(new URL(request.url()).pathname);
  });
  await page.setViewportSize({ width: info.project.name === "desktop" ? 1440 : 390, height: 900 });
  await page.goto("/library");
  const search = page.getByRole("searchbox", { name: "Tìm từ hoặc nghĩa" });
  await expect(search).toBeVisible();
  expect(requests).toEqual([]);

  await search.fill("airport");
  const results = page.getByRole("region", { name: "Trong từ điển" });
  await results.locator("summary", { hasText: "airport" }).first().click();
  await expect(results.locator(".lookup-sense").first()).toBeVisible();
  expect(requests).toEqual(["/dictionary/index.json", "/dictionary/a.json"]);

  await search.fill("hire");
  await page.getByRole("button", { name: /^hire / }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("nhân viên mới được tuyển", { exact: true })).toBeVisible();
  await expect(dialog.getByText("tuyển dụng", { exact: true })).toBeVisible();
  await dialog.getByText("Nghĩa khác trong từ điển · 1 nghĩa").click();
  await expect(dialog.getByText("hire staff", { exact: true })).toBeVisible();
  for (const theme of ["light", "dark"] as const) {
    await page.goto("/library?word=hire-13");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await setTheme(page, theme);
    await page.goto("/library?q=market&word=market-2");
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Cụm hay gặp" })).toBeVisible();
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`dictionary-word-${theme}.png`) });
    await page.goto("/library?q=air");
    await page.locator(".dictionary-result summary").first().click();
    await expect(page.locator(".dictionary-result .lookup-sense").first()).toBeVisible();
    expect((await scanAccessibility(page)).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator(".dictionary-result").first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`dictionary-search-${theme}.png`) });
  }
  expect((await readSnapshot(page)).events).toEqual([]);
});

test("library switches to the A–Z dictionary and back", async ({ page }) => {
  await page.goto("/library");
  const views = page.getByRole("group", { name: "Kiểu xem thư viện" });
  await views.getByRole("button", { name: "Từ điển A–Z" }).click();
  const browse = page.getByRole("region", { name: "Từ điển A–Z" });
  await expect(browse.locator(".dictionary-grid button")).toHaveCount(24);
  await browse.getByRole("button", { name: "H", exact: true }).click();
  await expect(browse.locator(".dictionary-grid strong").first()).toHaveText(/^h/i);
  await page.getByRole("searchbox", { name: "Tìm từ hoặc nghĩa" }).fill("hire");
  await browse.getByRole("button", { name: /^hire / }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".lookup-sense")).toHaveCount(2);
  expect((await scanAccessibility(page)).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Mở từ trong Bài 13" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Luyện từ này" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".dictionary-entry")).toBeVisible();
  await expect(page.locator('[role="dialog"]')).toHaveCount(1); // the word card has finished closing
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await scanAccessibility(page)).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await views.getByRole("button", { name: "Từ trong sách" }).click();
  await expect(page.locator(".library-row").first()).toBeVisible();
  expect((await readSnapshot(page))?.events ?? []).toEqual([]);
});
