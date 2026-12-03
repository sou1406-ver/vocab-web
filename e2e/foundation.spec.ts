import { expect, test } from "@playwright/test";
import { waitForVisualReady, setTheme, scanAccessibility } from "./app-ready";

test("global lookup, keyboard selection, saved toast and detail focus return", async ({ page }, testInfo) => {
  await page.goto("/lessons");
  await waitForVisualReady(page);
  await page.getByRole("button", { name: "Tra từ", exact: true }).focus();
  await page.keyboard.press("Control+k");
  const lookup = page.getByRole("dialog", { name: "Tra từ", exact: true });
  await expect(lookup).toBeVisible();
  await lookup.getByRole("combobox").fill("agreement");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const details = page.getByRole("dialog", { name: "Chi tiết từ", exact: true });
  await expect(details).toBeVisible();
  await expect(details.getByRole("heading", { name: "agreement", exact: true })).toBeVisible();
  if (testInfo.project.name === "mobile") await expect(page.locator(".word-drawer")).toBeVisible();
  await details.getByRole("button", { name: "Lưu vào bộ cá nhân", exact: true }).click();
  await expect(page.locator("[data-sonner-toast]")).toHaveText("Đã lưu");
  await page.keyboard.press("Escape");
  await expect(details).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Tra từ", exact: true })).toBeFocused();
  await page.goto("/progress");
  await page.keyboard.press("Meta+k");
  await expect(lookup).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(lookup).not.toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme} foundation uses the original reading font, accessible lookup and reduced motion`, async ({
    page,
  }, testInfo) => {
    await page.goto("/settings");
    await setTheme(page, theme);
    await page.goto("/library");
    await waitForVisualReady(page);
    await expect
      .poll(() => page.locator("main h1").evaluate((node) => getComputedStyle(node).fontFamily))
      .toContain("Noto Serif Variable");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Tra từ", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Tra từ", exact: true })).toBeVisible();
    const scan = await scanAccessibility(page);
    expect(scan.violations.map((v) => v.id)).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`foundation-${theme}.png`), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
