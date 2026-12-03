import { test, expect } from "@playwright/test";
import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";
import { readSnapshot } from "./speech-mock";

test("ordered WordDots, word previews and topic segments reflect actual learner progress", async ({ page }, info) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  await waitForSaved(page);
  const seed = await readSnapshot(page);
  await page.goto("/lessons");
  await waitForSaved(page);
  const rows = page.locator(".lesson-row");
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
  const dots = await second
    .locator(".word-dot")
    .evaluateAll((nodes) =>
      nodes.map((node) => ({
        id: node.getAttribute("data-word-id"),
        width: node.getBoundingClientRect().width,
        height: node.getBoundingClientRect().height,
      })),
    );
  expect(dots.map((dot) => dot.id)).toEqual(ids.slice(12, 24));
  expect(dots.every((dot) => dot.width === 6 && dot.height === 6)).toBe(true);
  await expect(second.locator(".word-dots")).toHaveCSS("gap", "3px");
  const segments = page.locator(".lesson-topic").first().locator(".topic-segment");
  await expect(segments).toHaveCount(5);
  await expect(segments.nth(0)).toHaveAttribute("data-state", "complete");
  await expect(segments.nth(1)).toHaveAttribute("data-state", "started");
  await expect(segments.nth(2)).toHaveAttribute("data-state", "new");
  await expect(segments.nth(1)).toHaveCSS("height", "4px");
  const ratio = await segments
    .nth(1)
    .evaluate((node) => node.firstElementChild!.getBoundingClientRect().width / node.getBoundingClientRect().width);
  expect(ratio).toBeCloseTo(0.25, 2);
  await expect(page.locator(".lessons-continue h2")).toContainText("Marketing");
  await expect(page.locator(".lessons-continue h2")).toHaveCSS("font-size", "20px");
  await expect(page.locator(".lessons-continue h2")).toHaveCSS("font-weight", "600");
  await expect(page.locator(".lessons-continue .preview-four > span:visible")).toHaveCount(4);
  await expect(rows.first().locator(".lesson-word-preview > span:visible")).toHaveCount(
    info.project.name === "mobile" ? 2 : 4,
  );
  await expect(rows.first().locator(".lesson-word-preview")).toContainText(
    "abide by · agreement · assurance · cancellation…",
  );
  await expect(rows.first().locator(".lesson-word-preview")).toHaveCSS("font-size", "12px");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const before = await readSnapshot(page);
  await page.evaluate(() => {
    const w = window as unknown as { dotChanges: number; dotObserver: MutationObserver };
    w.dotChanges = 0;
    w.dotObserver = new MutationObserver((changes) => {
      w.dotChanges += changes.length;
    });
    w.dotObserver.observe(document.querySelector(".lesson-rows")!, {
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
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`lesson-overview-${theme}.png`), fullPage: true });
  }
});
