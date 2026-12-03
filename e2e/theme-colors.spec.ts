import { scanAccessibility, setTheme, waitForVisualReady, waitForSaved } from "./app-ready";
import { test, expect } from "@playwright/test";

function luminance(color: string) {
  const hex = color.slice(1);
  const channels = color.startsWith("#")
    ? (hex.length === 3 ? hex.split("").map((digit) => digit + digit) : hex.match(/.{2}/g)!).map((value) =>
        parseInt(value, 16),
      )
    : color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number);
  const [r, g, b] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

for (const theme of ["light", "dark"] as const) {
  test(theme + " warm palette, focus and contrast", async ({ page }, testInfo) => {
    await page.goto("/settings");
    await setTheme(page, theme);
    const palette = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      return Object.fromEntries(
        [
          "bg",
          "surface",
          "border",
          "fg",
          "muted",
          "accent",
          "on-accent",
          "primary",
          "on-primary",
          "control-border",
          "success",
          "danger",
        ].map((n) => [n, css.getPropertyValue("--" + n).trim()]),
      );
    });
    expect(palette.bg.toLowerCase().replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, "#$1$1$2$2$3$3")).toBe(
      theme === "light" ? "#faf9f5" : "#262624",
    );
    expect(palette.surface.toLowerCase()).toBe(theme === "light" ? "#f0eee6" : "#1f1e1d");
    expect(palette.border.toLowerCase()).toBe(theme === "light" ? "#e3dfd3" : "#3e3e38");
    expect(palette.accent.toLowerCase()).toBe(theme === "light" ? "#c96442" : "#d97757");
    expect(palette["on-accent"]).toMatch(/^#(?:fff|ffffff)$/i);
    for (const fg of ["fg", "muted"])
      for (const bg of ["bg", "surface"])
        expect(contrast(palette[fg], palette[bg]), fg + " / " + bg).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.primary, palette["on-primary"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.accent, palette.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(palette["control-border"], palette.surface)).toBeGreaterThanOrEqual(3);
    for (const route of [
      "/",
      "/lessons",
      "/library",
      "/progress",
      "/settings",
      "/roots",
      "/leaderboard",
      "/knowledge",
      "/admin",
    ]) {
      await page.goto(route);
      await waitForSaved(page);
      await waitForVisualReady(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true);
      const result = await scanAccessibility(page);
      expect(
        result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
        route,
      ).toEqual([]);
    }
    await page.goto("/settings");
    await waitForVisualReady(page);
    const save = page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true });
    await save.focus();
    const focus = await save.evaluate((node) => {
      const css = getComputedStyle(node);
      return { width: css.outlineWidth, offset: css.outlineOffset, color: css.outlineColor };
    });
    expect(focus.width).toBe("2px");
    expect(focus.offset).toBe("2px");
    const button = await save.evaluate((node) => {
      const css = getComputedStyle(node);
      return { fg: css.color, bg: css.backgroundColor };
    });
    expect(contrast(button.fg, button.bg)).toBeGreaterThanOrEqual(4.5);
    const link = await page
      .getByRole("link", { name: "Hôm nay", exact: true })
      .first()
      .evaluate((node) => getComputedStyle(node).color);
    expect(contrast(link, palette.surface)).toBeGreaterThanOrEqual(4.5);
    await page.screenshot({ path: testInfo.outputPath(theme + "-settings.png"), fullPage: true });
  });
}
