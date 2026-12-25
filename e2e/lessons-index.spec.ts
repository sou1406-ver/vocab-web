import { expect, test } from "@playwright/test";
import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";
import { readSnapshot } from "./speech-mock";

test("starts Marketing from the lesson detail on desktop and mobile", async ({ page }, info) => {
  await page.goto("/books/toeic-600/lessons/2");
  const start = page.getByRole("button", { name: "Học 5 từ tiếp theo", exact: true });
  await expect(start).toBeEnabled();
  if (info.project.name === "mobile") await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    await page.screenshot({ path: info.outputPath(`marketing-${theme}.png`) });
  }
  await start.click();
  await expect(page).toHaveURL(/\/study$/);
  expect((await readSnapshot(page)).session).toMatchObject({ mode: "learn", title: "Bài 2 · Marketing" });
});

test("lessons shows the next lesson, ten topics and the lessons of the chosen topic in both themes", async ({
  page,
}, info) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  const seed = await readSnapshot(page);
  await page.goto("/lessons");
  const rows = page.locator(".lessons-entry");
  const tiles = page.locator(".topic-tile");
  await expect(tiles).toHaveCount(10);
  const ids: string[] = [];
  for (const name of [/^Kinh doanh/, /^Văn phòng/]) {
    await page.getByRole("button", { name }).click();
    await expect(rows).toHaveCount(5);
    ids.push(
      ...(await rows
        .locator(".lessons-dot")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-word-id")!))),
    );
  }
  expect(new Set(ids).size).toBe(120);
  const at = Date.now();
  for (const id of [...ids.slice(0, 15), ...ids.slice(60, 120)]) {
    seed.progress[id] = {
      startedAt: at - 86400000,
      startedDay: new Intl.DateTimeFormat("sv-SE", { timeZone: seed.settings.timezone }).format(at - 86400000),
      tested: true,
      box: 2,
      dueAt: id === ids[12] ? at - 1 : at + 86400000,
      correct: 1,
      incorrect: 0,
      policyVersion: 1,
    };
  }
  await page.evaluate(
    (snapshot) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("vocab-learn-v2", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("snapshots", "readwrite");
          tx.objectStore("snapshots").put(snapshot, "guest");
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
  const resume = page.getByRole("link", { name: "Học tiếp", exact: true });
  await expect(resume).toHaveCount(1);
  await expect(resume).toHaveAttribute("href", "/books/toeic-600/lessons/2");
  await expect(page.locator(".lessons-resume .scene-art")).toBeVisible();
  await expect(page.locator(".lessons-resume-copy")).toContainText("3/12 từ · khoảng 6 phút");
  const current = page.locator('.lessons-entry[aria-current="step"]');
  await expect(current).toHaveCount(1);
  await expect(current).toContainText("1 từ đến hạn");
  await expect(current.getByRole("img")).toHaveAttribute("aria-label", "3/12 từ đã học, 1 từ đến hạn");
  await expect(current.locator(".lessons-dot")).toHaveCount(12);
  await expect(current.locator('.lessons-dot[data-state="due"]')).toHaveAttribute("data-word-id", ids[12]);
  await expect(rows.first()).toContainText("Xong");
  await expect(rows.first().locator(".lessons-entry-status svg")).toHaveCount(1);
  await expect(rows.nth(2).locator(".lessons-entry-status")).toHaveText("12 từ");

  const office = page.getByRole("button", { name: /^Văn phòng 60\/60 từ/ });
  const business = page.getByRole("button", { name: /^Kinh doanh tổng quát 15\/60 từ/ });
  await expect(business).toHaveAttribute("aria-pressed", "true");
  await office.press("Enter");
  await expect(office).toHaveAttribute("aria-pressed", "true");
  await expect(business).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("region", { name: "Văn phòng" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Nối từ", exact: true })).toBeEnabled();
  await business.click();
  await expect(rows).toHaveCount(5);
  expect((await readSnapshot(page)).progress).toEqual(seed.progress);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const width = info.project.name === "mobile" ? 390 : 1366;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 920 });
  const titleBox = (await current.locator(".lessons-entry-title strong").boundingBox())!;
  const translationBox = (await current.locator(".lessons-entry-title > span").boundingBox())!;
  const dotsBox = (await current.locator(".lessons-dots").boundingBox())!;
  if (width === 390) {
    expect(translationBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height);
    expect(dotsBox.y).toBeGreaterThanOrEqual(translationBox.y + translationBox.height);
    await expect(rows.nth(3).locator(".lessons-entry-title strong")).toHaveCSS("text-overflow", "clip");
  } else expect(dotsBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width);
  await current.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(current).toBeFocused();
  await expect(current).toHaveCSS("outline-width", "2px");
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    await expect(current.locator('.lessons-dot[data-state="due"]')).toHaveCSS(
      "background-color",
      theme === "light" ? "rgb(139, 140, 20)" : "rgb(233, 240, 86)",
    );
    await expect(current.locator('.lessons-dot[data-state="learned"]').first()).toHaveCSS(
      "background-color",
      theme === "light" ? "rgb(23, 87, 127)" : "rgb(168, 217, 247)",
    );
    expect((await scanAccessibility(page)).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
      window.scrollTo(0, 0);
    });
    await page.screenshot({
      path: info.outputPath(`lessons-${width}-${theme}.png`),
      animations: "disabled",
      fullPage: true,
      style: "body { position: relative; } .mobile-nav { position: absolute; }",
    });
  }
  await resume.click();
  await expect(page.getByRole("heading", { name: "Marketing", exact: true })).toBeVisible();
});
