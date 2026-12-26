import { expect, test, type Page } from "@playwright/test";
import stories from "../content/books/toeic-600/stories.json" with { type: "json" };
import { scanAccessibility, setTheme } from "./app-ready";
import { mockSpeech, readSnapshot } from "./speech-mock";

const next = (page: Page) => page.getByRole("button", { name: "Tiếp tục", exact: true });

async function checkPage(page: Page) {
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await setTheme(page, "light");
}

test("Hôm nay offers both ways, and a lesson goes guess, flashcard, typing", async ({ page }, info) => {
  test.setTimeout(150_000);
  await mockSpeech(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hôm nay bạn muốn học kiểu nào?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Làm thử thách", exact: true })).toBeVisible();
  await checkPage(page);
  await page.screenshot({ path: info.outputPath("today.png"), fullPage: true });
  await page.getByRole("button", { name: "Học 5 từ mới" }).click();
  await expect(page).toHaveURL(/\/study/);
  const { steps } = (await readSnapshot(page)).session!.learnFlow!;
  const seen = new Set<string>();
  for (const [index, step] of steps.entries()) {
    await expect.poll(async () => (await readSnapshot(page)).session?.learnFlow?.index).toBe(index);
    if (!seen.has(step.kind)) {
      seen.add(step.kind);
      await checkPage(page);
      await page.screenshot({ path: info.outputPath(`step-${step.kind}.png`), fullPage: true });
    }
    if (step.kind === "flash") {
      const flip = page.getByRole("button", { name: "Lật thẻ", exact: true });
      const first = await page.locator(".flash-card strong").innerText();
      await flip.click();
      await page.screenshot({ path: info.outputPath("step-flash-back.png"), fullPage: true });
      await page.getByRole("button", { name: "Chưa thuộc", exact: true }).click();
      for (let left = step.items.length; left > 0; left--) {
        await expect(page.getByText(`Còn ${left} thẻ.`)).toBeVisible();
        if (left === 1) await expect(page.locator(".flash-card strong")).toHaveText(first);
        await flip.click();
        await page.getByRole("button", { name: "Đã thuộc", exact: true }).click();
      }
      continue;
    }
    if (step.kind !== "card" && "choices" in step) {
      await page.locator(".answer-option").filter({ hasText: step.answer }).first().click();
      if (step.kind === "choose") await page.screenshot({ path: info.outputPath("choose-answer.png"), fullPage: true });
    }
    await next(page).click();
  }
  expect(seen).toEqual(new Set(["guess", "card", "choose", "hear", "flash"]));
  await expect(page.getByText("Gõ lại", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("typing.png"), fullPage: true });
  const kinds = (await readSnapshot(page)).session!.questions.map(({ kind }) => kind);
  expect(kinds.slice(0, 5)).toEqual(Array(5).fill("cloze"));
  expect(kinds).toContain("listen-cloze");
});

test("a known word is skipped but still typed once", async ({ page }) => {
  await page.goto("/books/toeic-600/lessons/20");
  await page.getByRole("button", { name: "Học 5 từ tiếp theo", exact: true }).click();
  await page.getByRole("button", { name: "Đã biết từ này, bỏ qua", exact: true }).click();
  await expect.poll(async () => (await readSnapshot(page)).session?.learnFlow?.index).toBe(1);
  const { learnFlow, questions } = (await readSnapshot(page)).session!;
  const known = questions[0].wordId;
  expect(learnFlow!.steps.slice(1).some((step) => "wordId" in step && step.wordId === known)).toBe(false);
});

test("Thử thách ngày teaches three words from a passage and keeps the calendar", async ({ page }, info) => {
  test.setTimeout(120_000);
  await mockSpeech(page);
  await page.goto("/daily");
  await expect(page.getByRole("heading", { name: "Thử thách ngày", exact: true })).toBeVisible();
  await checkPage(page);
  await page.screenshot({ path: info.outputPath("calendar.png"), fullPage: true });
  await page.getByRole("link", { name: "Bắt đầu", exact: true }).click();
  await expect(page).toHaveURL(/\/daily\/story\/\d{4}-\d{2}-\d{2}/);
  const day = new URL(page.url()).pathname.split("/").at(-1)!;
  const order = Math.round((Date.parse(day) - Date.parse("2026-12-01")) / 86_400_000) % stories.length;
  const forms = [...stories[order].text.matchAll(/\{[^|]+\|([^}]+)\}/g)].map((match) => match[1]);
  for (let index = 0; index < 3; index++) {
    await expect(page.locator(".story-current")).toHaveText(forms[index]);
    if (!index) await checkPage(page);
    await page.locator(".answer-option").first().click();
    if (!index) await page.screenshot({ path: info.outputPath("story-guess.png"), fullPage: true });
    await next(page).click();
  }
  await checkPage(page);
  await page.screenshot({ path: info.outputPath("story-fill.png"), fullPage: true });
  for (const [index, form] of forms.entries())
    await page
      .getByRole("textbox", { name: `Chỗ trống ${index + 1}`, exact: true })
      .fill(index === 1 ? form[0] + "z".repeat(form.length - 1) : form);
  await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
  await expect(page.locator(".story-missed")).toHaveText(forms[1]);
  await checkPage(page);
  await page.screenshot({ path: info.outputPath("story-filled.png"), fullPage: true });
  await next(page).click();
  await expect(page.getByRole("heading", { name: "Gõ lại từ vừa sai" })).toBeVisible();
  await page.getByRole("button", { name: "Gợi ý: mở một chữ" }).click();
  await page.screenshot({ path: info.outputPath("story-typed.png"), fullPage: true });
  await page.getByRole("textbox", { name: "Từ còn thiếu", exact: true }).fill(forms[1]);
  await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
  await next(page).click();
  await expect(page.getByRole("heading", { name: "Xong thử thách hôm nay" })).toBeVisible();
  await checkPage(page);
  await page.screenshot({ path: info.outputPath("story-done.png"), fullPage: true });
  const { events, progress } = await readSnapshot(page);
  expect(events.map(({ mode, correct }) => `${mode}:${correct}`)).toEqual([
    "learn:true",
    "learn:false",
    "learn:true",
    "practice:true",
  ]);
  expect(Object.values(progress).filter(({ tested }) => tested)).toHaveLength(3);
  await page.getByRole("link", { name: "Xem lịch", exact: true }).click();
  await expect(page.getByRole("button", { name: /đã xong đúng ngày/ })).toHaveCount(1);
  await page.getByRole("button", { name: /^Ngày 1,/ }).click();
  await expect(page.getByRole("link", { name: /Làm bù|Bắt đầu|Làm lại/ })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Xong hôm nay, xem lịch" })).toBeVisible();
});
