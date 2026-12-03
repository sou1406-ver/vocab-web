import { test, expect } from "@playwright/test";
import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";
import { readSnapshot } from "./speech-mock";

test("ordered WordDots, word previews and lesson cards reflect actual learner progress", async ({ page }, info) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  await waitForSaved(page);
  const seed = await readSnapshot(page);
  await page.goto("/lessons");
  await waitForSaved(page);
  const rows = page.locator(".lesson-card");
  const ids = await rows
    .locator(".word-dot")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-word-id")!));
  expect(ids).toHaveLength(600);
  const at = Date.now();
  for (const [index, id] of ids.slice(0, 15).entries())
    seed.progress[id] = {
      startedAt: at - 864000000,
      startedDay: "2026-11-23",
      tested: true,
      box: 2,
      dueAt: index === 12 ? at - 1 : at + 86400000,
      correct: 1,
      incorrect: 0,
      policyVersion: 1,
    };
  await page.evaluate(
    (seed) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("vocab-learn-v2", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction("snapshots", "readwrite");
          tx.objectStore("snapshots").put(seed, "guest");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    seed,
  );
  await page.reload();
  await waitForSaved(page);
  await expect(rows.first().getByRole("img")).toHaveAttribute("aria-label", "12/12 từ đã học, 0 từ đến hạn");
  const second = rows.nth(1);
  await expect(second.getByRole("img")).toHaveAttribute("aria-label", "3/12 từ đã học, 1 từ đến hạn");
  await expect(second.locator(".word-dot").nth(0)).toHaveAttribute("data-state", "due");
  await expect(second.locator(".word-dot").nth(1)).toHaveAttribute("data-state", "learned");
  await expect(second.locator(".word-dot").nth(3)).toHaveAttribute("data-state", "new");
  const dots = await second.locator(".word-dot").evaluateAll((nodes) =>
    nodes.map((node) => ({
      id: node.getAttribute("data-word-id"),
      width: node.getBoundingClientRect().width,
      height: node.getBoundingClientRect().height,
    })),
  );
  expect(dots.map((dot) => dot.id)).toEqual(ids.slice(12, 24));
  expect(dots.every((dot) => dot.width === 8 && dot.height === 8)).toBe(true);
  await expect(second.locator(".word-dots")).toHaveCSS("gap", "4px");
  await expect(page.locator(".lesson-card.is-next")).toHaveCount(1);
  await expect(second).toHaveAttribute("aria-current", "step");
  await expect(rows.first().locator(".lesson-card-footer")).toContainText("12/12");
  await expect(rows.first().locator(".lesson-card-footer svg")).toHaveCount(1);
  await expect(page.locator(".lesson-badge")).toHaveCount(0);
  await expect(rows.first().locator(".lesson-word-preview > span:visible")).toHaveCount(4);
  // The final row spans the available width at every breakpoint.
  for (const width of [1366, 900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const bounds = await rows.evaluateAll((nodes) =>
      nodes.slice(0, 5).map((node) => {
        const { x, y, width } = node.getBoundingClientRect();
        return { x, y, width };
      }),
    );
    expect(bounds.filter(({ y }) => y === bounds[0].y)).toHaveLength(width === 1366 ? 3 : width === 900 ? 2 : 1);
    expect(bounds[4].x + bounds[4].width).toBeCloseTo(
      bounds[width === 1366 ? 2 : width === 900 ? 1 : 0].x + bounds[width === 1366 ? 2 : width === 900 ? 1 : 0].width,
      0,
    );
  }
  await expect(rows.first().locator(".lesson-word-preview")).toContainText(
    "abide by · agreement · assurance · cancellation…",
  );
  await expect(rows.first().locator(".lesson-word-preview")).toHaveCSS("font-size", "13px");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const before = await readSnapshot(page);
  await page.evaluate(() => {
    const w = window as unknown as { dotChanges: number; dotObserver: MutationObserver };
    w.dotChanges = 0;
    w.dotObserver = new MutationObserver((changes) => {
      w.dotChanges += changes.length;
    });
    w.dotObserver.observe(document.querySelector(".lesson-grid")!, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await rows.nth(0).hover();
  await rows.nth(1).hover();
  expect(
    await page.evaluate(() => {
      const w = window as unknown as { dotChanges: number; dotObserver: MutationObserver };
      w.dotObserver.disconnect();
      return w.dotChanges;
    }),
  ).toBe(0);
  expect((await readSnapshot(page)).progress).toEqual(before.progress);
  await page.mouse.move(0, 0);
  await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1440, height: 1000 });
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    const accent = theme === "light" ? "rgb(201, 100, 66)" : "rgb(217, 119, 87)";
    await expect(second.locator('.word-dot[data-state="learned"]').first()).toHaveCSS("background-color", accent);
    await expect(second.locator('.word-dot[data-state="due"]')).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(second.locator('.word-dot[data-state="due"]')).toHaveCSS("border-top-color", accent);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`lesson-overview-${theme}.png`), fullPage: true });
  }
});

test("lesson words follow progress and practice stays in a compact list", async ({ page }) => {
  await page.goto("/books/toeic-600/lessons/1");
  await waitForSaved(page);
  const words = page.getByRole("region", { name: "Từ vựng trong bài" });
  const practice = page.getByRole("region", { name: "Luyện thêm", exact: true });
  await expect(words.getByRole("button")).toHaveCount(12);
  await expect(practice.getByText("Luyện thêm không tăng bậc ôn.", { exact: true })).toHaveCount(1);
  expect(await words.evaluate((node) => node.previousElementSibling?.classList.contains("lesson-overview"))).toBe(true);
  expect(
    await practice.evaluate((node) =>
      node.previousElementSibling?.contains(document.getElementById("lesson-words-title")),
    ),
  ).toBe(true);
  const first = words.getByRole("button").first();
  await expect(first).toContainText("abide by");
  await expect(first.locator(".status-badge")).not.toBeEmpty();
  await first.click();
  await expect(page.getByRole("dialog", { name: "Chi tiết từ" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();
  const rows = practice.getByRole("listitem");
  expect(await rows.count()).toBeGreaterThan(3);
  for (const row of await rows.all()) {
    await expect(row.getByText(/^(?:≤)?\d+ câu$/)).toBeVisible();
    await expect(row.getByRole("button", { name: /^Luyện / })).toHaveText("Luyện");
    await expect(row.getByRole("button")).toHaveCSS("white-space", "nowrap");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
  }
});
