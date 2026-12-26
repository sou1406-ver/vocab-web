import { expect, test } from "@playwright/test";
import { scanAccessibility } from "./app-ready";
import { readSnapshot } from "./speech-mock";

test("practice starts from the menu, plays an arranged sentence and returns to the choices", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Luyện tập", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Luyện tập", level: 1 })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Từ đã học/ })).toHaveCount(0);
  // Any word of the book can come up, so nothing has to be studied first.
  await expect(page.getByRole("radio", { name: /Cả quyển/ })).toBeChecked();
  await page.getByRole("radio", { name: /Theo bài/ }).check();
  await page.getByLabel("Chọn bài").selectOption("2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Sắp xếp câu" }).click();
  await page.getByRole("button", { name: "Bắt đầu với 1 dạng" }).click();
  await expect(page.getByRole("heading", { name: "Xếp thành câu đúng" })).toBeVisible();
  const tiles = page.getByRole("group", { name: "Các mảnh để ghép" }).getByRole("button");
  for (let index = 0; index < (await tiles.count()); index++) await tiles.nth(index).click();
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.locator(".answer-feedback")).toBeVisible();
  await page.goto("/practice");
  // The round can be picked up again, or left for a new one at any time.
  await expect(page.getByRole("button", { name: /^Làm tiếp lượt dở \(1\// })).toBeVisible();
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await expect(page.locator(".study-counter")).toHaveText("1 / 10");
});

test("a lesson is kept while practising and goes on where it stopped", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await page.getByRole("button", { name: "Đã xem, thử nhớ lại" }).click();
  await expect(page.locator(".answer-option")).toHaveCount(4);
  const word = await page.locator(".question-prompt > p").first().textContent();
  await page.goto("/practice");
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await expect(page.locator(".study-counter")).toHaveText("1 / 10");
  await page.getByRole("button", { name: "Chưa nhớ, xem đáp án" }).click();
  await page.getByRole("button", { name: "Kết thúc tại đây" }).click();
  await page.getByRole("button", { name: "Quay lại bài đang học" }).click();
  await expect(page.locator(".question-prompt > p").first()).toHaveText(word!);
});

test("a round of one's own asks only the ticked words, in the chosen kinds", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Tự chọn từ/ }).check();
  await expect(page.getByRole("button", { name: "Bắt đầu", exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: /^agreement/ }).check();
  await page.getByRole("searchbox", { name: "Tìm từ để chọn" }).fill("budget");
  await page.getByRole("checkbox", { name: /^budget/ }).check();
  await expect(page.getByText("Đã chọn 2 từ")).toBeVisible();
  await page.getByRole("button", { name: "Part 5" }).click();
  await page.getByRole("button", { name: "Chọn nghĩa, chọn từ" }).click();
  await page.getByRole("button", { name: "5 câu", exact: true }).click();
  expect((await scanAccessibility(page)).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Bắt đầu với 2 dạng" }).click();
  await expect(page.locator(".study-counter")).toBeVisible();
  const { questions } = (await readSnapshot(page)).session!;
  expect(new Set(questions.map(({ wordId }) => wordId))).toEqual(new Set(["agreement-1", "budget-22"]));
});

test("verb questions explain the form after the answer", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Theo chủ đề/ }).check();
  await page.getByRole("button", { name: "Chia động từ" }).click();
  await page.getByRole("button", { name: "Bắt đầu với 1 dạng" }).click();
  await expect(page.getByRole("heading", { name: "Chia động từ trong ngoặc" })).toBeVisible();
  const input = page.locator("#typed-answer");
  await input.click();
  await page.keyboard.type("zzzzzzzzzzzzzzzzzzzzzzzz");
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.locator(".verb-note")).not.toBeEmpty();
});

test("a missed choice is explained and the question returns at the end", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "Chọn nghĩa, chọn từ" }).click();
  await page.getByRole("button", { name: "Bắt đầu với 1 dạng" }).click();
  await expect(page.locator(".study-counter")).toHaveText("1 / 10");
  const options = page.locator(".answer-option");
  await expect(options).toHaveCount(4);
  // The first option may be right a few times in a row, so try until one is wrong.
  for (let tries = 1; tries <= 8; tries++) {
    await options.first().click();
    await expect(page.locator(".answer-feedback")).toBeVisible();
    if (await page.locator(".wrong-option").count()) {
      await expect(page.locator(".choice-note")).toContainText(/danh từ|động từ|tính từ|trạng từ/);
      await expect(page.locator(".missed-word")).toBeVisible();
      await expect(page.getByText("Câu này sẽ quay lại ở cuối lượt.")).toBeVisible();
      await expect(page.locator(".study-counter")).toHaveText(`${tries} / 11`);
      return;
    }
    await page.getByRole("button", { name: "Từ tiếp theo" }).click();
  }
  throw new Error("The first option was right eight times");
});

test("one press runs a mixed round and another goes straight on", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await expect(page.locator(".study-counter")).toHaveText("1 / 10");
  await page.getByRole("button", { name: "Chưa nhớ, xem đáp án" }).click();
  await expect(page.locator(".missed-word")).toBeVisible();
  await page.getByRole("button", { name: "Từ tiếp theo" }).click();
  await page.getByRole("button", { name: "Kết thúc tại đây" }).click();
  await expect(page.getByRole("heading", { name: "Còn 1 từ chưa thuộc" })).toBeVisible();
  expect((await scanAccessibility(page)).violations).toEqual([]);
  // The missed word is waiting on the practice page too.
  await page.getByRole("link", { name: "Đổi từ hoặc dạng bài" }).click();
  await expect(page.getByRole("button", { name: "Luyện 1 từ này" })).toBeVisible();
  expect((await scanAccessibility(page)).violations).toEqual([]);
  await page.goto("/study");
  await page.getByRole("button", { name: "Luyện tiếp" }).click();
  await expect(page.locator(".study-counter")).toHaveText("1 / 10");
});

test("an upright monitor uses the labelled rail and its full height", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones have their own layout.");
  await page.setViewportSize({ width: 1037, height: 1808 });
  await page.goto("/practice");
  const nav = page.locator(".sidebar .nav-item").first();
  await expect(nav.locator("span")).toBeVisible();
  expect((await page.locator(".sidebar").boundingBox())!.width).toBeLessThan(130);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const footer = (await page.locator(".app-footer").boundingBox())!;
  expect(footer.y + footer.height).toBeGreaterThan(1700);
});
