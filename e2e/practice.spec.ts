import { expect, test } from "@playwright/test";

test("practice starts from the menu, plays an arranged sentence and returns to the choices", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Luyện tập", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Luyện tập", level: 1 })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Trộn nhiều dạng" })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Từ đã học/ })).toHaveCount(0);
  await page.getByLabel("Chọn bài").selectOption("2");
  await page.getByRole("radio", { name: "Sắp xếp câu" }).check();
  await expect(page.getByRole("radio", { name: "Sắp xếp câu" })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.getByRole("heading", { name: "Xếp thành câu đúng" })).toBeVisible();
  const tiles = page.getByRole("group", { name: "Các mảnh để ghép" }).getByRole("button");
  for (let index = 0; index < (await tiles.count()); index++) await tiles.nth(index).click();
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.locator(".answer-feedback")).toBeVisible();
  await page.goto("/practice");
  await expect(page.getByRole("button", { name: "Tiếp tục lượt đang học" })).toBeVisible();
});

test("verb questions explain the form after the answer", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Theo chủ đề/ }).check();
  await page.getByRole("radio", { name: "Chia động từ" }).check();
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.getByRole("heading", { name: "Chia động từ trong ngoặc" })).toBeVisible();
  const input = page.locator("#typed-answer");
  await input.click();
  await page.keyboard.type("zzzzzzzzzzzzzzzzzzzzzzzz");
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.locator(".verb-note")).not.toBeEmpty();
});
