import { scanAccessibility } from "./app-ready";
import { test, expect } from "@playwright/test";
import { signInReviewer } from "./reviewer";
import type { Snapshot } from "../src/domain/types";

test("guests cannot open admin tools or see an admin menu entry", async ({ page }) => {
  await page.goto("/review");
  await expect(page).toHaveURL(/\/admin#content$/);
  await expect(page.getByRole("heading", { name: "Admin", exact: true })).toBeVisible();
  await expect(
    page.getByText("Khu vực này dành cho tài khoản được cấp quyền kiểm tra nội dung.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Khu vực admin" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Bộ lọc nội dung" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click();
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);
});

test("only the reviewer claim opens all exercise previews without recording learning", async ({
  page,
  request,
}, testInfo) => {
  test.skip(process.env.FIREBASE_SYNC_EMULATOR_TEST !== "1", "Requires local Firebase emulators.");
  test.setTimeout(90000);
  const uid = await signInReviewer(page, request, testInfo.project.name);
  await page.goto("/admin#content");
  await page.getByRole("tab", { name: "Xem trước bài tập", exact: true }).click();
  await expect(page.getByRole("region", { name: "Bộ lọc nội dung" })).toBeVisible();
  const readOwnSnapshot = () =>
    page.evaluate(
      (uid) =>
        new Promise<Snapshot | undefined>((resolve, reject) => {
          const open = indexedDB.open("vocab-learn-v2", 1);
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction("snapshots", "readonly");
            const read = tx.objectStore("snapshots").get(`user:${uid}`);
            read.onsuccess = () => resolve(read.result?.snapshot);
            read.onerror = () => reject(read.error);
            tx.oncomplete = () => db.close();
          };
        }),
      uid,
    );
  const before = await readOwnSnapshot();
  const formats = await page
    .getByLabel("Dạng bài", { exact: true })
    .locator("option")
    .evaluateAll((nodes) => nodes.map((node) => (node as HTMLOptionElement).value));
  for (const format of formats) {
    await page.getByLabel("Dạng bài", { exact: true }).selectOption(format);
    await expect(
      page
        .locator(".review-question")
        .first()
        .or(page.getByText("Bài này chưa có câu phù hợp cho dạng đã chọn.", { exact: true })),
    ).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  const after = await readOwnSnapshot();
  expect(after?.events ?? []).toEqual(before?.events ?? []);
  expect(after?.progress ?? {}).toEqual(before?.progress ?? {});
  expect(after?.session ?? null).toEqual(before?.session ?? null);
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click();
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  expect((await scanAccessibility(page)).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("content-review.png"), fullPage: true });
});
