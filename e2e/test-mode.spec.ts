import { expect, test, type Page } from "@playwright/test";
import { scanAccessibility } from "./app-ready";
import { signInReviewer } from "./reviewer";

/** Everything saved for real on this device. The revision is left out: a cloud sync raises it without new data. */
const savedSnapshots = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open("vocab-learn-v2", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const read = open.result.transaction("snapshots").objectStore("snapshots").getAll();
          read.onerror = () => reject(read.error);
          read.onsuccess = () => {
            open.result.close();
            resolve(JSON.stringify(read.result, (key, value) => (key === "revision" ? undefined : value)));
          };
        };
      }),
  );

test("a test left open survives a reload and leaving it brings the real data back", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".streak-fire")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Chế độ thử" })).toHaveCount(0);
  await page.evaluate(() => {
    const at = Date.now();
    const day = new Date(at).toISOString().slice(0, 10);
    const event = { sessionId: "s", wordId: "x", at, day, correct: true, assisted: false, mode: "review" };
    const snapshot = {
      schemaVersion: 2,
      revision: 0,
      settings: { name: "", dailyNew: 10, timezone: "Asia/Ho_Chi_Minh", theme: "light" },
      progress: {},
      events: [{ ...event, id: "s:0" }],
      session: null,
      history: [],
      customWords: [],
      imports: [],
      legacyArchives: [],
    };
    sessionStorage.setItem("vocab:test-mode:v1", JSON.stringify(snapshot));
  });
  await page.reload();
  const bar = page.getByRole("complementary", { name: "Chế độ thử" });
  await expect(bar).toBeVisible();
  await expect(page.locator(".streak-fire[data-lit]")).toBeVisible();
  expect(await bar.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  const before = await savedSnapshots(page);
  await bar.getByRole("button", { name: "Qua ngày mới" }).click();
  await bar.getByRole("button", { name: "Qua ngày mới" }).click();
  await expect(page.locator(".streak-fire[data-lit]")).toHaveCount(0);
  await page.goto("/study");
  await page.goto("/books/mat-goc/lessons/1");
  await page.getByRole("button", { name: /Học 5 từ tiếp theo/ }).click();
  await expect(page.getByRole("heading", { name: "Xem đoạn phim, đoán nghĩa" })).toBeVisible();
  expect((await scanAccessibility(page)).violations.map(({ id }) => id)).toEqual([]);
  await bar.getByRole("button", { name: "Thoát" }).click();
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Xem đoạn phim, đoán nghĩa" })).toHaveCount(0);
  expect(await savedSnapshots(page)).toBe(before);
  await page.reload();
  await expect(page.locator("main")).toBeVisible();
  await expect(bar).toHaveCount(0);
});

test("the admin panel opens lessons, reviews, challenges, realms and pages on made-up data", async ({
  page,
  request,
}, testInfo) => {
  test.skip(process.env.FIREBASE_SYNC_EMULATOR_TEST !== "1", "Requires local Firebase emulators.");
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signInReviewer(page, request, testInfo.project.name);
  const panel = page.getByRole("heading", { name: "Mở cả web với dữ liệu giả" });
  const bar = page.getByRole("complementary", { name: "Chế độ thử" });
  const back = async () => {
    await bar.getByRole("link", { name: "Bảng thử" }).click();
    await expect(panel).toBeVisible();
  };
  await page.goto("/admin");
  await expect(panel).toBeVisible();
  expect((await scanAccessibility(page)).violations.map(({ id }) => id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  await page.screenshot({ path: testInfo.outputPath("panel.png"), fullPage: true });
  const before = await savedSnapshots(page);

  await page.getByRole("button", { name: "Mất gốc", exact: true }).click();
  const optionsOf = (label: string) =>
    page
      .getByLabel(label, { exact: true })
      .locator("option")
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLOptionElement).value));
  for (const [label, button] of [
    ["Bước trong lượt học", "Mở bước này"],
    ["Dạng luyện thêm", "Mở dạng này"],
  ]) {
    for (const value of await optionsOf(label)) {
      await page.getByLabel(label, { exact: true }).selectOption(value);
      await page.getByRole("button", { name: button }).click();
      const missing = page.getByText(/^Bài này (chưa có câu|không có bước)/);
      await expect(bar.or(missing).first()).toBeVisible();
      if (await missing.count()) continue;
      await expect(page, value).toHaveURL(/\/study$/);
      await expect(page.locator("main h1")).toBeVisible();
      await back();
    }
  }
  for (const name of ["Lượt ôn từ đến hạn", "Đột phá lên Luyện Khí"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page).toHaveURL(/\/study$/);
    await expect(page.locator("main h1")).toBeVisible();
    await back();
  }
  await page.getByRole("button", { name: "Thử thách đã làm xong" }).click();
  await expect(page.getByText("Xong hôm nay")).toHaveCount(2);
  await bar.getByRole("button", { name: "Qua ngày mới" }).click();
  await expect(page.getByText("Đã làm 0/5")).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath("bar.png") });
  await back();
  await page.getByRole("button", { name: "Xem Tiên Đế" }).click();
  await expect(page.getByText("Bạn đang ở cảnh giới 12/12")).toBeVisible();
  await back();
  for (const button of await page.locator(".test-pages tbody tr td:nth-child(3) button").all()) {
    const name = await button.getAttribute("aria-label");
    await page.getByRole("button", { name: name!, exact: true }).click();
    await expect(bar).toBeVisible();
    await expect(page.locator("main h1"), name!).toBeVisible();
    await back();
  }
  // The account keeps its real data and name while a test is on.
  expect(await savedSnapshots(page)).toBe(before);
  await bar.getByRole("button", { name: "Thoát" }).click();
  await expect(bar).toHaveCount(0);
  expect(errors).toEqual([]);
});
