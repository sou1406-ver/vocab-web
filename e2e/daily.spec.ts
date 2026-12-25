import { expect, test, type Page } from "@playwright/test";
import { scanAccessibility, setTheme } from "./app-ready";
import { mockSpeech, readSnapshot, speechLog } from "./speech-mock";

const sizes = (project: string) => ({ width: project === "mobile" ? 360 : 1440, height: 900 });
const saved = (page: Page, kind: string) =>
  page.evaluate((kind) => JSON.parse(localStorage.getItem(`vocab:daily:${kind}:guest:toeic-600`) ?? "null"), kind);
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("Part 5: five questions with an explanation, kept after a reload, saved as practice", async ({ page }, info) => {
  await page.setViewportSize(sizes(info.project.name));
  await page.goto("/daily");
  expect(await fits(page)).toBe(true);
  await page.getByRole("link", { name: "Bắt đầu Part 5" }).click();
  for (let index = 0; index < 5; index++) {
    await expect(page.getByText(`Câu ${index + 1}/5`)).toBeVisible();
    await page.locator(".answer-option").first().click();
    await expect(page.locator(".daily-explain")).toContainText(/Đúng rồi|Đáp án là/);
    expect(await fits(page)).toBe(true);
    if (index === 0) {
      for (const theme of ["light", "dark"] as const) {
        await setTheme(page, theme);
        expect((await scanAccessibility(page)).violations).toEqual([]);
        await page.screenshot({ path: info.outputPath(`part5-${theme}.png`), fullPage: true });
      }
    }
    if (index === 1) {
      // The next question is the third one, and the first two are not asked again.
      const before = await saved(page, "part-5");
      await page.reload();
      await expect(page.getByText("Câu 3/5")).toBeVisible();
      expect(await saved(page, "part-5")).toEqual(before);
    } else await page.getByRole("button", { name: index === 4 ? "Xem kết quả" : "Câu tiếp theo" }).click();
  }
  await expect(page.getByRole("heading", { name: /^Đúng \d\/5 câu$/ })).toBeVisible();
  const snapshot = await readSnapshot(page);
  expect(snapshot.events).toHaveLength(5);
  expect(snapshot.events.every(({ mode }) => mode === "practice")).toBe(true);
  expect(snapshot.progress).toEqual({});
  expect(snapshot.session).toBeNull();
  await page.goto("/daily");
  await expect(page.getByText("Xong hôm nay")).toHaveCount(1);
  // Another device has the answers but not the set.
  await page.evaluate(() => localStorage.removeItem("vocab:daily:part-5:guest:toeic-600"));
  await page.goto("/daily/part-5");
  await expect(page.getByRole("heading", { name: /^Đúng \d\/5 câu$/ })).toBeVisible();
});

test("dictation: fill the blanks, and the machine voice steps in when the film cannot open", async ({ page }, info) => {
  await mockSpeech(page);
  await page.route("https://voa-video-ns.akamaized.net/**", (route) => route.abort());
  await page.setViewportSize(sizes(info.project.name));
  await page.goto("/daily/dictation");
  for (let index = 0; index < 5; index++) {
    await expect(page.getByText(`Câu ${index + 1}/5`)).toBeVisible();
    const item = (await saved(page, "dictation"))?.items[index];
    if (index === 0) await expect(page.getByText("câu này nghe bằng giọng máy")).toBeVisible();
    await page.getByRole("button", { name: "Nghe câu này" }).click();
    const spoken = (await speechLog(page)).at(-1)!.text;
    if (item) expect(spoken).toBe(item.en);
    const inputs = page.locator(".daily-line input");
    expect(await fits(page)).toBe(true);
    if (index === 0) {
      expect((await scanAccessibility(page)).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath("dictation-blanks.png"), fullPage: true });
      await page.getByRole("button", { name: "Chịu, xem đáp án" }).click();
      await expect(page.locator(".daily-explain")).toContainText("Đúng 0/");
    } else {
      const { items } = await saved(page, "dictation");
      const { en, blanks } = items[index] as { en: string; blanks: { start: number; end: number }[] };
      for (const [blank, { start, end }] of blanks.entries())
        await inputs.nth(blank).fill(index === 1 && blank === 0 ? "wrong" : en.slice(start, end).toUpperCase());
      await page.keyboard.press("Enter");
      await expect(page.locator(".daily-explain")).toContainText(
        `Đúng ${blanks.length - (index === 1 ? 1 : 0)}/${blanks.length} từ`,
      );
      if (index === 1) {
        for (const theme of ["light", "dark"] as const) {
          await setTheme(page, theme);
          expect((await scanAccessibility(page)).violations).toEqual([]);
          await page.screenshot({ path: info.outputPath(`dictation-${theme}.png`), fullPage: true });
        }
      }
    }
    await page.getByRole("button", { name: index === 4 ? "Xem kết quả" : "Câu tiếp theo" }).click();
  }
  await expect(page.getByRole("heading", { name: "Đúng 3/5 câu" })).toBeVisible();
  expect(await fits(page)).toBe(true);
  const { events } = await readSnapshot(page);
  expect(events.map(({ questionKind }) => questionKind)).toEqual(Array(5).fill("listen-type"));
});
