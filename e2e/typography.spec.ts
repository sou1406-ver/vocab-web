import { test, expect } from "@playwright/test";
import { waitForVisualReady } from "./app-ready";

test("Vietnamese headings use the bundled font and supporting text stays readable", async ({ page }) => {
  await page.goto("/progress");
  const heading = page.locator("main h1");
  await expect(heading).toBeVisible();
  await waitForVisualReady(page);
  const styles = await page.evaluate(() => {
    const css = (selector: string) => getComputedStyle(document.querySelector(selector)!);
    return {
      font: css("main h1").fontFamily,
      body: parseFloat(css("body").fontSize),
      label: parseFloat(css(".cultivation-card .muted").fontSize),
    };
  });
  expect(styles.font).toContain("Be Vietnam Pro");
  expect(styles.body).toBeGreaterThanOrEqual(16);
  expect(styles.label).toBeGreaterThanOrEqual(14);
  await page.goto("/lessons");
  await waitForVisualReady(page);
  await expect(page.locator(".eyebrow")).toHaveCount(0);
  const titleSize = await page.locator("main h1").evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  expect(titleSize).toBeGreaterThanOrEqual(28);
  await page.goto("/");
  await waitForVisualReady(page);
  await expect(page.locator(".hero-label")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
