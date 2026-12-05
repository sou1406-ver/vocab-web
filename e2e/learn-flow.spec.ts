import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { mockSpeech, readSnapshot } from "./speech-mock";
import { scanAccessibility, setTheme, waitForResult } from "./app-ready";
import { lessonLabels, lessonQuestionGroups, lessonStages, type LessonPilot } from "../src/domain/lesson-pilot";

const path = "/books/toeic-600/lessons/1";
const pilot = JSON.parse(
  readFileSync(new URL("../content/books/toeic-600/lessons/1.json", import.meta.url), "utf8"),
) as LessonPilot;

test("bundled draft keeps the existing lesson visible", async ({ page }) => {
  await page.goto(path);
  await expect(page.getByRole("button", { name: "Học 5 từ tiếp theo" })).toBeEnabled();
  await expect(page.getByRole("navigation", { name: "Các chặng bài học" })).toHaveCount(0);
});

test("completes the five reviewed lesson stages with durable scores and targeted evidence", async ({ page }, info) => {
  test.setTimeout(240_000);
  page.setDefaultTimeout(12_000);
  await page.addInitScript(
    ({ pilot, stages }) => {
      for (const section of stages) pilot[section].status = "reviewed";
      localStorage.setItem(
        "vocab:content-edits:v1",
        JSON.stringify({
          at: Date.now(),
          edits: [
            {
              id: "exercise~toeic-600~lesson-pilot:1",
              bookId: "toeic-600",
              kind: "exercise",
              target: "lesson-pilot:1",
              lessonId: 1,
              data: pilot,
              hidden: false,
              updatedAt: 1,
            },
          ],
        }),
      );
    },
    { pilot, stages: lessonStages },
  );
  await page.addInitScript(() => {
    if (!("SpeechRecognition" in window) && !("webkitSpeechRecognition" in window))
      Object.defineProperty(window, "SpeechRecognition", { value: class {} });
  });
  await mockSpeech(page);
  await page.goto(path);
  const nav = page.getByRole("navigation", { name: "Các chặng bài học" });
  const chooseStage = (stage: keyof typeof lessonLabels) =>
    nav.getByRole("button", { name: new RegExp(lessonLabels[stage]) }).click();
  for (const theme of ["light", "dark"] as const) {
    await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1366, height: 900 });
    await setTheme(page, theme);
    for (const stage of lessonStages) {
      await chooseStage(stage);
      if (stage === "context") {
        const blank = page.getByRole("button", { name: "Chỗ trống 1", exact: true });
        expect(
          await blank.evaluate(
            (el) =>
              el.getBoundingClientRect().height < Number.parseFloat(getComputedStyle(el.parentElement!).lineHeight),
          ),
        ).toBe(true);
        await expect(page.locator(".pilot-bank")).toHaveCSS("position", "sticky");
        expect(
          await page.locator(".pilot-passage").evaluate((passage) => {
            const panel = passage.closest(".pilot-panel")!.getBoundingClientRect();
            return passage.getBoundingClientRect().right <= panel.right;
          }),
        ).toBe(true);
      }
      if (stage === "reading") {
        await page.locator(".pilot-question").first().getByRole("radio").first().focus();
        await expect(page.locator(".pilot-reading-blank[data-current]")).toHaveText("[1]");
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      expect((await scanAccessibility(page)).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`${stage}-${theme}.png`), animations: "disabled" });
      if (info.project.name === "desktop") {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.screenshot({ path: info.outputPath(`${stage}-${theme}-1440.png`), animations: "disabled" });
        await page.setViewportSize({ width: 1366, height: 900 });
      }
    }
  }
  await chooseStage("words");
  await expect(page.getByText("0/12 từ đã học · Chặng 1/5", { exact: true })).toBeVisible();
  await expect(page.locator(".pilot-word-list mark").filter({ hasText: /^cancellations$/ })).toHaveCount(1);
  const firstEntry = page.locator(".pilot-word-list > li").first();
  const translate = firstEntry.getByRole("button", { name: "Dịch ví dụ của abide by" });
  await expect(firstEntry.locator(".pilot-example-label")).toHaveText(["a.", "b."]);
  await translate.click();
  for (const { vi } of pilot.words.items[0].examples) await expect(firstEntry.getByText(vi)).toBeVisible();
  await translate.click();
  for (const { vi } of pilot.words.items[0].examples) await expect(firstEntry.getByText(vi)).toHaveCount(0);
  await page.getByRole("button", { name: "Che nghĩa" }).click();
  await expect(page.getByText(pilot.words.items[0].definitionEn, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Luyện từ trong bài" })).toHaveCount(1);
  await page.getByRole("button", { name: "Luyện 12 từ", exact: true }).click();
  await expect(page).toHaveURL(/\/study/);
  await expect(page.getByRole("heading", { name: "Đoán nghĩa trong câu" })).toBeVisible();
  const initial = (await readSnapshot(page)).session!;
  const flow = initial.learnFlow!;
  expect(new Set(flow.steps.map(({ kind }) => kind))).toEqual(
    new Set(["guess", "card", "listen", "match", "tiles", "drag", "arrange", "speak"]),
  );
  const bank = (group: string) => page.getByRole("group", { name: group, exact: true });
  const next = page.getByRole("button", { name: "Tiếp tục", exact: true });
  const check = page.getByRole("button", { name: "Kiểm tra", exact: true });
  for (const [index, step] of flow.steps.entries()) {
    await expect.poll(async () => (await readSnapshot(page)).session?.learnFlow?.index).toBe(index);
    if (step.kind === "guess") {
      if (index === 0) await page.keyboard.press(String(step.choices.indexOf(step.answer) + 1));
      else await page.locator(".answer-option").filter({ hasText: step.answer }).first().click();
      await next.click();
      if (index === 0) {
        await expect(page.getByText(/Bạn đoán:/)).toContainText(step.answer);
        await page.reload();
        await expect(page.getByText(/Bạn đoán:/)).toContainText(step.answer);
      }
    } else if (step.kind === "card") {
      await next.click();
    } else if (step.kind === "listen") {
      await page.locator(".answer-option").filter({ hasText: step.answer }).first().click();
      await next.click();
    } else if (step.kind === "match") {
      for (const item of step.items) {
        await bank("Từ tiếng Anh").getByRole("button", { name: item.term, exact: true }).click();
        await bank("Nghĩa tiếng Việt").getByRole("button", { name: item.meaning, exact: true }).click();
      }
      await next.click();
    } else if (step.kind === "tiles" || step.kind === "arrange") {
      const tiles = bank(step.kind === "tiles" ? "Các ký tự" : "Các từ");
      for (const item of step.kind === "tiles" ? Array.from(step.answer) : step.answer) {
        await tiles
          .locator("button:not([aria-disabled='true'])")
          .and(page.getByRole("button", { name: item === " " ? "Dấu cách" : item, exact: true }))
          .first()
          .click();
      }
      await check.click();
      await next.click();
    } else if (step.kind === "drag") {
      for (const [position, item] of step.items.entries()) {
        const pick = bank("Từ để điền").getByRole("button", { name: item.answer, exact: true });
        const blank = page.getByRole("button", { name: `Chỗ trống câu ${position + 1}`, exact: true });
        if (info.project.name === "desktop") await pick.dragTo(blank);
        else {
          await pick.tap();
          // Tap fallback uses the same question and completion state as drag.
          await blank.tap();
        }
      }
      await check.click();
      await next.click();
    } else {
      await page.getByRole("button", { name: "Bỏ qua", exact: true }).click();
    }
  }
  await expect(page.getByRole("textbox", { name: "Đáp án của bạn" })).toBeVisible();
  expect((await readSnapshot(page)).events).toEqual([]);
  for (const [index, question] of initial.questions.entries()) {
    const input = page.getByRole("textbox", { name: "Đáp án của bạn" });
    await input.fill(question.answer as string);
    await input.press("Enter");
    const breakthrough = page.getByRole("heading", { name: /Luyện Khí/ });
    if (index === 9) {
      await expect(breakthrough).toBeVisible();
      await next.click();
    }
    await page
      .getByRole("button", { name: index === initial.questions.length - 1 ? "Xem kết quả" : "Từ tiếp theo" })
      .click();
  }
  await waitForResult(page);
  const result = await readSnapshot(page);
  expect(result.events.map(({ id }) => id)).toEqual(initial.questions.map((_, index) => `${initial.id}:${index}`));
  expect(result.events.every(({ correct, mode }) => correct && mode === "learn")).toBe(true);
  await page.getByRole("link", { name: "Quay lại bài học" }).click();
  await expect(page).toHaveURL(new RegExp(path));
  await expect(nav.getByRole("button", { name: /Words to Learn.*Xong/ })).toBeVisible();
  for (const stage of lessonStages.slice(1)) {
    await chooseStage(stage);
    const questions = lessonQuestionGroups(pilot, stage);
    if (stage === "context") {
      for (const [index, { answer }] of questions.entries()) {
        const word = page.getByRole("button", { name: answer, exact: true });
        const blank = page.getByRole("button", { name: `Chỗ trống ${index + 1}`, exact: true });
        if (info.project.name === "desktop" && index === 0) await word.dragTo(blank);
        else {
          await word.click();
          await blank.click();
        }
      }
    } else {
      const fields = page.locator("fieldset.pilot-question");
      for (const [index, question] of questions.entries()) {
        const option = question.options.indexOf(question.answer);
        await fields.nth(index).getByRole("radio").nth(option).check();
      }
    }
    await page.getByRole("button", { name: "Nộp chặng", exact: true }).click();
    await expect(page.getByText(`Đúng ${questions.length}/${questions.length}`, { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Xem kết quả", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kết quả bài học" })).toBeVisible();
  const final = await readSnapshot(page);
  const targeted = lessonStages
    .slice(1)
    .flatMap((stage) => lessonQuestionGroups(pilot, stage))
    .filter((q) => q.wordId);
  expect(final.events.filter(({ mode }) => mode === "practice")).toHaveLength(targeted.length);
  expect(final.progress["abide-by-1"].dueAt).toBe(result.progress["abide-by-1"].dueAt);
  await page.reload();
  await expect(nav.getByRole("button", { name: /Reading.*Xong/ })).toBeVisible();
});
