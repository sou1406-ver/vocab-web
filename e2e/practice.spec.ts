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

test("a missed choice is explained and the question returns at the end", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: "Chọn nghĩa, chọn từ" }).check();
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.locator(".study-counter")).toHaveText("1 / 10");
  const options = page.locator(".answer-option");
  await expect(options).toHaveCount(4);
  // The first option may be right a few times in a row, so try until one is wrong.
  for (let tries = 1; tries <= 8; tries++) {
    await options.first().click();
    await expect(page.locator(".answer-feedback")).toBeVisible();
    if (await page.locator(".wrong-option").count()) {
      await expect(page.locator(".choice-note")).toContainText(/danh từ|động từ|tính từ|trạng từ/);
      await expect(page.getByText("Câu này sẽ quay lại ở cuối lượt.")).toBeVisible();
      await expect(page.locator(".study-counter")).toHaveText(`${tries} / 11`);
      return;
    }
    await page.getByRole("button", { name: "Từ tiếp theo" }).click();
  }
  throw new Error("The first option was right eight times");
});
