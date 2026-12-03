import { expect, test } from "@playwright/test";
import { readSnapshot } from "./speech-mock";
import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";

test("study supports Enter, numbered choices, H hints and Escape without losing progress", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bắt đầu học" }).click();
  await expect(page.getByRole("region", { name: "Tu vi trong lượt", exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Tiến độ lượt học", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đã xem, thử nhớ lại", exact: true }).press("Enter");
  await waitForSaved(page);
  await page.locator(".study-heading h1").focus();
  await page.keyboard.press("h");
  await expect(page.getByRole("group", { name: "Các loại gợi ý" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Các loại gợi ý" })).not.toBeVisible();
  await expect(page).toHaveURL(/\/study$/);
  const before = await readSnapshot(page);
  const question = before.session!.questions[before.session!.index];
  if (question.options?.length) {
    const answer = question.options.indexOf(question.answer as string);
    await page.locator(".study-heading h1").focus();
    await page.keyboard.press(String(answer + 1));
  } else {
    const input = page.getByRole("textbox", { name: "Đáp án của bạn" });
    await input.fill(question.answer as string);
    await input.press("Enter");
  }
  await expect(page.locator(".answer-feedback")).toBeVisible();
  await waitForSaved(page);
  const answered = await readSnapshot(page);
  expect(answered.events).toHaveLength(1);
  expect(answered.events[0].id).toBe(`${answered.session!.id}:0`);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("button", { name: "Tiếp tục học" }).click();
  expect((await readSnapshot(page)).events).toEqual(answered.events);
  await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1440, height: 1000 });
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`focus-${theme}.png`), fullPage: true });
  }
});
