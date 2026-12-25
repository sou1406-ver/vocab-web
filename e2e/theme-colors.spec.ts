import { expect, test } from "@playwright/test";
import { scanAccessibility, setTheme, waitForVisualReady } from "./app-ready";
import { readSnapshot } from "./speech-mock";

const palettes = {
  light: {
    bg: "#f9f6f5",
    surface: "#ffffff",
    "surface-2": "#f0e9ea",
    border: "#e2d7da",
    fg: "#351e28",
    muted: "#6a5460",
    accent: "#17577f",
    "accent-soft": "#d7efff",
    "on-accent": "#ffffff",
    success: "#5a7343",
    "success-soft": "#e6ecdc",
    danger: "#b0143f",
    "danger-soft": "#fce4ea",
    due: "#8b8c14",
  },
  dark: {
    bg: "#1c1016",
    surface: "#2a1922",
    "surface-2": "#3b2531",
    border: "#503743",
    fg: "#f9f0ec",
    muted: "#c5b0b9",
    accent: "#a8d9f7",
    "accent-soft": "#1d3a4d",
    "on-accent": "#1c1016",
    success: "#bccf9f",
    "success-soft": "#303b27",
    danger: "#ff93ab",
    "danger-soft": "#4d1c2d",
    due: "#e9f056",
  },
} as const;

function channels(color: string) {
  return color.startsWith("#")
    ? color
        .slice(1)
        .match(/../g)!
        .map((part) => parseInt(part, 16))
    : color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number);
}
const rgb = (hex: string) => `rgb(${channels(hex).join(", ")})`;

function luminance(color: string) {
  const [r, g, b] = channels(color).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(text: string, background: string) {
  const a = luminance(text);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

for (const theme of ["light", "dark"] as const) {
  const expected = palettes[theme];
  const buttonBackground = theme === "light" ? "#ff5c34" : "#ff6d48";
  const buttonText = theme === "light" ? "#2b1620" : "#1c1016";

  test(`${theme} palette keeps text contrast and the existing responsive layout`, async ({ page }, info) => {
    const width = info.project.name === "mobile" ? 390 : 1366;
    await page.setViewportSize({ width, height: width === 390 ? 844 : 920 });
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/");
    await expect(page.locator(".today-side")).toBeVisible();
    await setTheme(page, theme);
    const logo = page.locator(width === 390 ? ".mobile-brand img" : ".sidebar .brand img");
    await expect(logo).toHaveAttribute("src", `/brand/logo-${width === 390 ? theme : "dark"}.svg`);
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute(
      "href",
      "/favicon.svg?v=word-card",
    );
    await expect(page.locator(".topbar")).toHaveCSS("background-color", rgb(expected.bg));
    if (width === 390) {
      await expect(page.getByRole("navigation", { name: "Điều hướng trên điện thoại" })).toHaveCSS(
        "background-color",
        rgb(expected.bg),
      );
    } else {
      const sidebar = page.locator(".sidebar");
      const current = sidebar.locator("a[aria-current=page]");
      const link = sidebar.getByRole("link", { name: "Bài học", exact: true });
      await expect(sidebar).toHaveCSS("background-color", rgb("#351e28"));
      await expect(link).toHaveCSS("color", rgb("#dccbd2"));
      await expect(current).toHaveCSS("background-color", rgb("#51303e"));
      await expect(current).toHaveCSS("color", rgb("#fff6f1"));
      await expect(current).toHaveCSS("border-left-width", "2px");
      await expect(current).toHaveCSS("border-left-color", rgb("#e9f056"));
      await link.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await expect(link).toHaveCSS("outline-color", rgb("#e9f056"));
      await link.evaluate((element) => (element as HTMLElement).blur());
    }
    const primary = page.getByRole("button", { name: "Bắt đầu", exact: true });
    await expect(primary).toHaveCSS("background-color", rgb(buttonBackground));
    await expect(primary).toHaveCSS("color", rgb(buttonText));

    const tokens = await page.evaluate(
      (names) => {
        const root = getComputedStyle(document.documentElement);
        return Object.fromEntries(names.map((name) => [name, root.getPropertyValue(`--${name}`).trim()]));
      },
      [...Object.keys(expected), "success-text", "due-text"],
    );
    expect(tokens).toMatchObject(expected);
    const ratios: Record<string, number> = {};
    for (const fg of ["fg", "muted", "accent", "due-text"]) {
      for (const bg of ["bg", "surface", "surface-2", "accent-soft"]) {
        const pair = `${fg} / ${bg}`;
        ratios[pair] = contrast(tokens[fg], tokens[bg]);
        expect(ratios[pair], pair).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(tokens["success-text"], expected["success-soft"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(expected.danger, expected["danger-soft"])).toBeGreaterThanOrEqual(4.5);
    for (const path of ["/", "/lessons", "/books/toeic-600/lessons/1", "/library", "/progress", "/settings"]) {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      const scan = await scanAccessibility(page);
      expect(
        scan.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
        path,
      ).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
    }
    const save = page.getByRole("button", { name: "Lưu tuỳ chọn" });
    await expect(save).toHaveCSS("background-color", rgb(buttonBackground));
    await expect(save).toHaveCSS("color", rgb(buttonText));
    await save.hover();
    await waitForVisualReady(page);
    await expect
      .poll(() => save.evaluate((element) => getComputedStyle(element).backgroundColor))
      .not.toBe(rgb(buttonBackground));
    await info.attach("text-contrast", { body: JSON.stringify(ratios, null, 2), contentType: "application/json" });
  });

  test(`${theme} Study distinguishes correct and incorrect answers with accessible feedback`, async ({
    page,
  }, info) => {
    const width = info.project.name === "mobile" ? 390 : 1366;
    await page.setViewportSize({ width, height: width === 390 ? 844 : 920 });
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/books/toeic-600/lessons/1");
    await setTheme(page, theme);
    await page.getByRole("button", { name: "Luyện chọn nghĩa / chọn từ", exact: true }).click();
    const snapshot = await readSnapshot(page);
    const [first, second] = snapshot.session!.questions;
    if (first.kind !== "meaning" || second.kind !== "word-choice") throw new Error("Recognition fixture");
    const feedback = page.locator(".answer-feedback");
    await page
      .locator(".answer-option")
      .filter({ hasText: first.options.find((option) => option !== first.answer)! })
      .click();
    await expect(feedback).toHaveCSS("background-color", rgb(expected["danger-soft"]));
    await expect(feedback.locator(".status-mark__cross")).toHaveCSS("opacity", "1");
    await expect(page.locator(".wrong-option > svg")).toHaveCount(1);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: info.outputPath(`study-wrong-${width}-${theme}.png`), fullPage: true });

    await page.getByRole("button", { name: "Từ tiếp theo", exact: true }).click();
    await page.locator(".answer-option").filter({ hasText: second.answer }).click();
    await expect(feedback).toHaveCSS("background-color", rgb(expected["success-soft"]));
    await expect(feedback.locator(".status-mark__check")).toHaveCSS("opacity", "1");
    await expect(page.locator(".correct-option > svg")).toHaveCount(1);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: info.outputPath(`study-correct-${width}-${theme}.png`), fullPage: true });
  });
}
