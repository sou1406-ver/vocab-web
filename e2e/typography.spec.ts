import { test, expect } from "@playwright/test";
import { waitForVisualReady } from "./app-ready";

test("Vietnamese headings use the bundled font and supporting text stays readable", async ({ page }) => {
  await page.goto("/progress");
  const heading = page.getByRole("heading", { name: "Mỗi chút đều có giá trị." });
  await expect(heading).toBeVisible();
  await waitForVisualReady(page);
  const styles = await page.evaluate(() => {
    const css = (selector: string) => getComputedStyle(document.querySelector(selector)!);
    return {
      font: css("main h1").fontFamily,
      body: parseFloat(css("body").fontSize),
      label: parseFloat(css(".page-subtitle").fontSize),
    };
  });
  expect(styles.font).toContain("Noto Serif");
  expect(styles.body).toBeGreaterThanOrEqual(16);
  expect(styles.label).toBeGreaterThanOrEqual(14);
  await page.goto("/lessons");
  await waitForVisualReady(page);
  await expect(page.getByRole("heading", { name: "Bài học", exact: true })).toHaveCSS("font-family", /Be Vietnam Pro/);
  await expect(page.locator(".lessons-index .eyebrow")).toHaveCount(0);
  await page.goto("/");
  await waitForVisualReady(page);
  expect(
    await page.locator(".hero-label").evaluate((node) => parseFloat(getComputedStyle(node).letterSpacing)),
  ).toBeLessThanOrEqual(0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
