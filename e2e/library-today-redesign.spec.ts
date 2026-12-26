import { expect, test, type Page } from "@playwright/test";
import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";
import { mockSpeech, readSnapshot } from "./speech-mock";
import type { Snapshot } from "../src/domain/types";

const at = Date.parse("2026-12-04T03:00:00Z");
const today = "2026-12-04";
const day = 86400000;
const themes = ["light", "dark"] as const;
const screenshotStyle =
  "body { position: relative; } .mobile-nav { position: absolute; } .skip-link { visibility: hidden; }";

async function snapshot(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  return readSnapshot(page);
}

async function seed(page: Page, value: Snapshot) {
  await page.evaluate(
    (state) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("vocab-learn-v2", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const transaction = db.transaction("snapshots", "readwrite");
          transaction.objectStore("snapshots").put(state, "guest");
          transaction.onerror = () => reject(transaction.error);
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    value,
  );
}

function entry({ due = false, incorrect = 0, introduced = false } = {}): Snapshot["progress"][string] {
  return {
    startedAt: introduced ? at : at - day,
    startedDay: introduced ? today : "2026-12-03",
    box: 2,
    dueAt: due ? at - 1 : at + day,
    tested: true,
    correct: 1,
    incorrect,
    policyVersion: 1,
  };
}

async function capture(page: Page, path: string, fullPage = true) {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.screenshot({ path, fullPage, style: screenshotStyle });
}

test("Library searches, filters, pages, and keeps the word panel in browser history", async ({ page }, info) => {
  const width = info.project.name === "mobile" ? 390 : 1366;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 920 });
  await mockSpeech(page);
  await page.clock.setFixedTime(at);
  const initial = await snapshot(page);
  initial.progress["abide-by-1"] = entry({ due: true });
  initial.progress["agreement-1"] = entry({ incorrect: 3 });
  initial.savedWords = ["agreement-1"];
  await seed(page, initial);
  await page.goto("/library");
  const search = page.getByRole("searchbox");
  const rows = page.locator(".library-row-open");
  const dialog = page.getByRole("dialog", { name: "Chi tiết từ", exact: true });
  const filterSheet = page.getByRole("dialog", { name: "Bộ lọc thư viện" });
  const filterTrigger = page.getByRole("button", { name: /^Lọc \(\d+\)$/ });
  const mobile = info.project.name === "mobile";
  const filterArea = mobile ? filterSheet : page;
  await expect(rows).toHaveCount(24);
  await expect(page.getByText("600 từ · 2 đã học · 1 đã lưu")).toBeVisible();
  if (!mobile) {
    await search.focus();
    await page.keyboard.press("Tab");
    const scope = page.getByRole("button", { name: "Lọc theo bài" });
    await expect(scope).toBeFocused();
    await expect(page.getByLabel("Chủ đề", { exact: true })).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Chủ đề", { exact: true })).toBeVisible();
  }
  for (const theme of themes) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await capture(page, info.outputPath(`library-list-${width}-${theme}.png`));
    await rows.filter({ hasText: /^agreement/ }).click();
    await expect(dialog.getByRole("heading", { name: "agreement", exact: true })).toBeVisible();
    await expect(dialog.getByRole("region", { name: "Lịch sử học" })).toBeVisible();
    await expect(page).toHaveURL(/word=agreement-1/);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    const body = dialog.locator(".library-detail-body");
    const footer = dialog.locator(".word-save");
    const last = dialog.getByRole("region", { name: "Lịch sử học" }).locator("dd").last();
    const footerBefore = (await footer.boundingBox())!;
    expect(await body.evaluate((panel) => panel.scrollHeight > panel.clientHeight)).toBe(true);
    await body.evaluate((panel) => panel.scrollTo(0, panel.scrollHeight));
    await expect(last).toBeInViewport({ ratio: 1 });
    const lastBox = (await last.boundingBox())!;
    const footerAfter = (await footer.boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(footerAfter.y);
    expect(footerAfter.y).toBeCloseTo(footerBefore.y, 0);
    await expect(footer).toHaveCSS("border-top-width", "1px");
    await page.screenshot({ path: info.outputPath(`library-detail-${width}-${theme}.png`) });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(rows.filter({ hasText: /^agreement/ })).toBeFocused();
    if (mobile) {
      await filterTrigger.click();
      await expect(filterSheet).toBeVisible();
      expect((await scanAccessibility(page)).violations).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(filterSheet).toHaveCount(0);
      await expect(filterTrigger).toBeFocused();
    }
  }
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await search.fill("thoa thuan");
  await expect(page).toHaveURL(/q=thoa\+thuan/);
  await expect(rows.filter({ hasText: /^agreement/ })).toBeVisible();
  if (mobile) {
    await expect(filterTrigger).toHaveText("Lọc (0)");
    await filterTrigger.click();
    await expect(filterSheet).toBeVisible();
  }
  await filterArea.getByRole("button", { name: "Đã lưu", exact: true }).click();
  await expect(rows).toHaveCount(1);
  if (mobile) {
    await filterSheet.getByRole("button", { name: "Xem kết quả" }).click();
    await expect(filterTrigger).toHaveText("Lọc (1)");
    await expect(filterTrigger).toBeFocused();
  }
  await page.getByRole("button", { name: "Xoá tìm kiếm" }).click();
  if (mobile) await filterTrigger.click();
  await filterArea.getByRole("button", { name: "Đến hạn", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await filterArea.getByRole("button", { name: "Từng làm sai", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("sai 3 lần");
  await filterArea.getByRole("button", { name: "Tất cả", exact: true }).click();
  await filterArea.getByLabel("Chủ đề", { exact: true }).selectOption("business");
  await filterArea.getByLabel("Bài", { exact: true }).selectOption("1");
  await expect(rows).toHaveCount(12);
  await filterArea.getByLabel("Sắp xếp", { exact: true }).selectOption("az");
  if (mobile) {
    await filterSheet.getByRole("button", { name: "Xem kết quả" }).click();
    await expect(filterTrigger).toHaveText("Lọc (3)");
  }
  const alphabet = page.getByRole("navigation", { name: "Nhảy đến chữ cái" });
  if (width === 1366) await expect(alphabet).toBeVisible();
  else await expect(alphabet).not.toBeVisible();
  await rows.first().click();
  const original = await page.getByRole("dialog").locator(".word-heading h2").innerText();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("dialog").locator(".word-heading h2")).not.toHaveText(original);
  const shared = page.url();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(shared);
  await expect(dialog).toBeVisible();
  await page.goto(shared);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).not.toHaveURL(/word=/);
  await expect(dialog).toHaveCount(0);
  await search.fill("mot tu khong ton tai 1234");
  await expect(page.getByRole("heading", { name: "Không có từ khớp" })).toBeVisible();
  await page.getByRole("button", { name: "Xoá bộ lọc" }).click();
  await expect(rows).toHaveCount(24);
  await page.goto("/library?word=agreement-1");
  await dialog.getByRole("button", { name: "Luyện từ này", exact: true }).click();
  await expect(page).toHaveURL(/\/study$/);
  const practice = await readSnapshot(page);
  expect(practice.session?.mode).toBe("practice");
  expect(practice.progress).toEqual(initial.progress);
});

test("Today shows new, in-progress and completed states in both themes", async ({ page }, info) => {
  const width = info.project.name === "mobile" ? 390 : 1366;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 920 });
  await mockSpeech(page);
  await page.clock.setFixedTime(at);
  const baseline = await snapshot(page);
  const shoot = async (state: string) => {
    for (const theme of themes) {
      await setTheme(page, theme);
      expect((await scanAccessibility(page)).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await capture(page, info.outputPath(`today-${state}-${width}-${theme}.png`));
      await page.screenshot({
        path: info.outputPath(`today-${state}-${width}-${theme}-viewport.png`),
        style: ".skip-link { visibility: hidden; }",
      });
    }
  };
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Thêm một bước tiến" })).toBeVisible();
  await expect(page.getByText("Không có từ cần ôn", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Ôn trước/ })).toHaveCount(0);
  await expect(page.locator(".today-streak")).toHaveClass(/\bpanel\b/);
  await expect(page.getByText(/Thứ Sáu, 4\/12/i)).toBeVisible();
  await expect(page.locator(".today-dashboard .primary")).toHaveCount(1);
  const ring = page.getByRole("progressbar", { name: "Số câu đã làm hôm nay" });
  await expect(ring).toHaveAttribute("aria-valuenow", "0");
  expect(
    (await page.getByRole("button", { name: "Bắt đầu", exact: true }).boundingBox())!.height,
  ).toBeGreaterThanOrEqual(48);
  await expect(page.locator(".today-streak-value")).toHaveCSS("font-size", "52px");
  await expect(page.locator(".today-side .cultivation-avatar")).toHaveCSS("width", width === 390 ? "96px" : "120px");
  const art = (await page.locator(".today-session .scene-art").boundingBox())!;
  const copyPosition = (await page.getByRole("heading", { name: "Thêm một bước tiến" }).boundingBox())!;
  if (width === 390) expect(art.y + art.height).toBeLessThanOrEqual(copyPosition.y);
  else expect(art.x).toBeGreaterThanOrEqual(copyPosition.x + copyPosition.width);
  await shoot("new");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/knowledge");
  const translation = page.locator(".daily-word-example summary");
  await translation.focus();
  await page.keyboard.press("Enter");
  await expect(translation.locator("..")).toHaveAttribute("open", "");
  await expect(translation.locator("svg")).toHaveCSS("transition-property", "none");
  await page.keyboard.press("Enter");
  await expect(translation.locator("..")).not.toHaveAttribute("open", "");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  await page.getByRole("button", { name: /^Nối từ/ }).click();
  await expect(page).toHaveURL(/\/study$/);
  const started = await readSnapshot(page);
  expect(started.session!.questions[0].kind).toBe("match");
  // A practice round waits on its own page; Today only counts lessons and reviews.
  await page.goto("/practice");
  await page.getByRole("button", { name: /^Làm tiếp lượt dở/ }).click();
  expect((await readSnapshot(page)).session!.id).toBe(started.session!.id);
  await page.goto("/");
  await page.locator(".today-session-actions button").first().click();
  await expect(page).toHaveURL(/\/study$/);
  const lesson = (await readSnapshot(page)).session!;
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^Còn \d+ câu nữa$/ })).toBeVisible();
  await shoot("active");
  await page.getByRole("button", { name: "Tiếp tục học" }).click();
  expect((await readSnapshot(page)).session!.id).toBe(lesson.id);

  await page.goto("/library");
  await expect(page.locator(".library-row-open")).toHaveCount(24);
  const ids = await page
    .locator(".library-row-open")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-word-id")!));
  const completed = structuredClone(baseline);
  for (const id of ids.slice(0, completed.settings.dailyNew)) completed.progress[id] = entry({ introduced: true });
  completed.events.push(
    ...ids.slice(0, completed.settings.dailyNew).map((wordId, index) => ({
      id: `sample:${index}`,
      sessionId: "sample",
      wordId,
      at,
      day: today,
      mode: "learn" as const,
      correct: true,
      assisted: false,
    })),
  );
  completed.events.push(
    ...ids.slice(0, 8).map((wordId, index) => ({
      id: `previous-week:${index}`,
      sessionId: "previous-week",
      wordId,
      at: at - 7 * day,
      day: "2026-11-27",
      mode: "practice" as const,
      correct: true,
      assisted: false,
    })),
  );
  await seed(page, completed);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Xong việc hôm nay" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Số câu đã làm hôm nay" })).toHaveAttribute(
    "aria-valuenow",
    String(completed.settings.dailyNew),
  );
  await expect(page.locator(".today-week li[data-studied]")).toHaveCount(1);
  await shoot("done");
});

test("Only review and quick practice start directly using the existing study modes", async ({ page }) => {
  await mockSpeech(page);
  await page.clock.setFixedTime(at);
  const baseline = await snapshot(page);
  await page.goto("/library?lesson=19");
  await expect(page.locator(".library-row-open")).toHaveCount(12);
  const ids = await page
    .locator(".library-row-open")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-word-id")!));
  expect(ids.length).toBe(12);
  for (const id of ids) baseline.progress[id] = entry({ due: true, incorrect: 3 });
  await seed(page, baseline);
  await page.goto("/");
  await expect(page.getByText("12 cần ôn", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Cần ôn hôm nay" })).toHaveCount(0);
  await expect(page.locator(".today-start")).toHaveText("Ôn trước (12)");
  await page.getByRole("button", { name: "Học từ mới (10)", exact: true }).click();
  await expect(page).toHaveURL(/\/study$/);
  expect((await readSnapshot(page)).session?.mode).toBe("learn");
  await seed(page, baseline);
  await page.goto("/");
  await page.getByRole("button", { name: "Ôn trước (12)", exact: true }).click();
  await expect(page).toHaveURL(/\/study$/);
  const review = (await readSnapshot(page)).session!;
  expect(review.mode).toBe("review");
  // A word with several meanings is reviewed by meaning: "toeic-600:charge-19:fee" belongs to charge-19.
  expect(review.questions.every(({ wordId }) => ids.includes(wordId.split(":")[1] ?? wordId))).toBe(true);

  for (const [label, kind] of [
    [/^Nghe 5 phút/, "listen-choice"],
    [/^Từ hay sai/, "cloze"],
    [/^Đặt câu/, "write-sentence"],
  ] as const) {
    await seed(page, baseline);
    await page.goto("/");
    await waitForSaved(page);
    await page.getByRole("button", { name: label }).click();
    await expect(page).toHaveURL(/\/study$/);
    const started = await readSnapshot(page);
    expect(started.session!.mode).toBe("practice");
    expect(started.session!.questions[0].kind).toBe(kind);
    expect(started.progress).toEqual(baseline.progress);
  }
});
