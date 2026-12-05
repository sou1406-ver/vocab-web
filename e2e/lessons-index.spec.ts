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

test("lessons shows real progress, filters and collapsible topics in both themes", async ({ page }, info) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  const seed = await readSnapshot(page);
  await page.goto("/lessons");
  const rows = page.locator(".lessons-entry");
  await expect(rows).toHaveCount(50);
  const ids = await rows
    .locator(".lessons-dot")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-word-id")!));
  expect(ids).toHaveLength(600);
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
  await expect(page.locator(".lessons-stats dd")).toHaveText(["75", "6", "1"]);
  const resume = page.getByRole("link", { name: "Học tiếp", exact: true });
  await expect(resume).toHaveCount(1);
  await expect(resume).toHaveAttribute("href", "/books/toeic-600/lessons/2");
  const topicArt = page.locator(".lessons-resume .illustration");
  await expect(topicArt).toHaveAttribute("src", "/illustrations/topics/business.webp");
  await expect.poll(() => topicArt.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(512);
  await expect(page.locator(".lessons-resume-meta")).toHaveText("3/12 từ · 1 từ đến hạn · khoảng 6 phút");
  await expect(page.locator(".lessons-next-words")).toHaveText(/^Tiếp theo: [^,]+, [^,]+, [^,]+$/);
  const current = page.locator('.lessons-entry[aria-current="step"]');
  await expect(current).toHaveCount(1);
  await expect(current).toContainText("1 từ đến hạn");
  await expect(current.getByRole("img")).toHaveAttribute("aria-label", "3/12 từ đã học, 1 từ đến hạn");
  await expect(current.locator(".lessons-dot")).toHaveCount(12);
  await expect(current.locator('.lessons-dot[data-state="due"]')).toHaveAttribute("data-word-id", ids[12]);
  await expect(rows.first()).toContainText("Xong");
  await expect(rows.first().locator(".lessons-entry-status svg")).toHaveCount(1);
  await expect(rows.nth(2).locator(".lessons-entry-status")).toHaveText("12 từ");

  const office = page.getByRole("button", { name: /Văn phòng Office Issues 60\/60 từ/ });
  await expect(page.locator(".lessons-topic-review")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Ôn lại Kinh doanh tổng quát", exact: true })).toHaveAttribute(
    "href",
    "/books/toeic-600/lessons/2",
  );
  const officeActions = page.getByRole("button", { name: "Thao tác chủ đề: Văn phòng" });
  await officeActions.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Ôn lại", exact: true })).toHaveAttribute(
    "href",
    "/books/toeic-600/lessons/6",
  );
  await expect(menu.getByRole("menuitem", { name: "Nối từ", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(officeActions).toBeFocused();
  await expect(page.locator(".lessons-topic-toggle[aria-expanded=true]")).toHaveCount(2);
  await expect(page.getByRole("button", { name: /Nhân sự Personnel/ })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: /Du lịch Travel/ })).toHaveAttribute("aria-expanded", "false");
  await expect(office).toHaveAttribute("aria-expanded", "false");
  await office.press("Enter");
  await expect(office).toHaveAttribute("aria-expanded", "true");
  await office.press("Enter");
  await expect(office).toHaveAttribute("aria-expanded", "false");

  const filters = page.getByRole("group", { name: "Trạng thái bài học" });
  await filters.getByRole("button", { name: "Đang học", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await filters.getByRole("button", { name: "Chưa học", exact: true }).click();
  await expect(rows).toHaveCount(43);
  await filters.getByRole("button", { name: "Đã xong", exact: true }).click();
  await expect(rows).toHaveCount(6);
  const select = page.getByRole("combobox", { name: "Chủ đề", exact: true });
  await select.selectOption({ label: "Văn phòng" });
  await filters.getByRole("button", { name: "Đang học", exact: true }).click();
  await expect(page.getByText("Không có bài phù hợp với bộ lọc.")).toBeVisible();
  await select.selectOption("all");
  await filters.getByRole("button", { name: "Tất cả", exact: true }).click();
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
    await expect(topicArt).toHaveCSS("background-color", theme === "light" ? "rgb(232, 238, 240)" : "rgb(34, 52, 90)");
    await expect(select).toHaveCSS("appearance", "none");
    await expect(current.locator('.lessons-dot[data-state="due"]')).toHaveCSS(
      "background-color",
      theme === "light" ? "rgb(154, 107, 15)" : "rgb(224, 176, 74)",
    );
    await expect(current.locator('.lessons-dot[data-state="learned"]').first()).toHaveCSS(
      "background-color",
      theme === "light" ? "rgb(11, 110, 133)" : "rgb(76, 201, 224)",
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
