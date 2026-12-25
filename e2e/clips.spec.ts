import { expect, test, type Page } from "@playwright/test";
import clips from "../content/books/toeic-600/clips.json" with { type: "json" };
import { scanAccessibility, setTheme, waitForResult } from "./app-ready";
import { mockSpeech, readSnapshot } from "./speech-mock";

const path = "/books/toeic-600/lessons/32";

// Stands in for YouTube: time runs 20 times faster and the player records what it was asked to do.
async function mockYouTube(page: Page) {
  await page.route("https://www.youtube.com/iframe_api", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
        window.clipLog = [];
        window.YT = { Player: class {
          constructor(element, options) {
            this.options = options; this.time = 0; this.since = 0; this.state = -1;
            const frame = document.createElement("iframe");
            frame.title = "YouTube video player";
            frame.srcdoc = "<body style='background:#234'></body>";
            element.replaceWith(frame);
            this.frame = frame;
            clipLog.push(["load", options.videoId]);
            setTimeout(() => options.events.onReady(), 20);
          }
          set(state) { this.time = this.getCurrentTime(); this.since = Date.now(); this.state = state; setTimeout(() => this.options.events.onStateChange({ data: state })); }
          playVideo() { clipLog.push(["play"]); this.set(1); }
          pauseVideo() { clipLog.push(["pause", this.getCurrentTime()]); this.set(2); }
          seekTo(time) { clipLog.push(["seek", time]); this.time = time; this.since = Date.now(); }
          getCurrentTime() { return this.time + (this.state === 1 ? (Date.now() - this.since) / 50 : 0); }
          destroy() { clipLog.push(["destroy"]); this.frame.remove(); }
        } };
        window.onYouTubeIframeAPIReady();`,
    }),
  );
}
const log = (page: Page) =>
  page.evaluate(() => (window as unknown as { clipLog: [string, (string | number)?][] }).clipLog);

test("lesson 32 opens with guessing from the film, then memorising, then writing sentences", async ({ page }, info) => {
  test.setTimeout(180_000);
  await mockYouTube(page);
  await mockSpeech(page);
  await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1440, height: 900 });
  await page.goto(path);
  await page.getByRole("button", { name: "Học 5 từ tiếp theo", exact: true }).click();
  await expect(page).toHaveURL(/\/study/);
  const flow = (await readSnapshot(page)).session!.learnFlow!;
  const next = page.getByRole("button", { name: "Tiếp tục", exact: true });
  let shown = 0;
  for (const [index, step] of flow.steps.entries()) {
    await expect.poll(async () => (await readSnapshot(page)).session?.learnFlow?.index).toBe(index);
    if (step.kind === "guess") {
      const clip = clips.find(({ wordId }) => wordId === step.wordId);
      await expect(
        page.getByRole("heading", { name: clip ? "Xem đoạn phim, đoán nghĩa" : "Đoán nghĩa trong câu" }),
      ).toBeVisible();
      if (clip) {
        await expect(page.getByText(clip.line.en, { exact: true })).toBeVisible();
        await expect(page.getByText(clip.clue)).toHaveCount(0);
        const play = page.getByRole("button", { name: "Xem đoạn phim", exact: true });
        await expect(play).toBeEnabled();
        if (!shown) {
          for (const theme of ["light", "dark"] as const) {
            await setTheme(page, theme);
            await expect(play).toBeEnabled();
            expect((await scanAccessibility(page)).violations).toEqual([]);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
            await page.screenshot({ path: info.outputPath(`clip-${theme}.png`), fullPage: true });
          }
        }
        await play.click();
        await expect(page.getByRole("button", { name: "Xem lại đoạn này", exact: true })).toBeVisible();
        const calls = await log(page);
        expect(calls).toContainEqual(["load", clip.video]);
        expect(calls).toContainEqual(["seek", clip.start]);
        const stopped = calls.findLast(([name]) => name === "pause")![1] as number;
        expect(stopped).toBeGreaterThanOrEqual(clip.end);
      }
      const wrong = step.choices.find((choice) => choice !== step.answer)!;
      await page
        .locator(".answer-option")
        .filter({ hasText: shown ? step.answer : wrong })
        .first()
        .click();
      if (clip) {
        await expect(page.getByText(clip.clue, { exact: true })).toBeVisible();
        await expect(page.getByText(clip.line.vi, { exact: true })).toBeVisible();
        if (!shown) await page.screenshot({ path: info.outputPath("clip-answer.png"), fullPage: true });
        shown++;
      }
      await next.click();
    } else if (step.kind === "card") await next.click();
    else if (step.kind === "listen") {
      await page.locator(".answer-option").filter({ hasText: step.answer }).first().click();
      await next.click();
    } else break;
  }
  expect(shown).toBeGreaterThanOrEqual(3);
  await page.getByRole("button", { name: "Kết thúc tại đây", exact: true }).click();
});

test("the guess still works from the line when YouTube cannot open", async ({ page }) => {
  await page.route("https://www.youtube.com/**", (route) => route.abort());
  await page.goto(path);
  await page.getByRole("button", { name: "Học 5 từ tiếp theo", exact: true }).click();
  const flow = (await readSnapshot(page)).session!.learnFlow!;
  for (const step of flow.steps) {
    if (step.kind === "guess" && clips.some(({ wordId }) => wordId === step.wordId)) break;
    if (step.kind === "guess") await page.locator(".answer-option").first().click();
    await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  }
  await expect(page.getByText(/^Không mở được video/)).toBeVisible();
  await page.keyboard.press("1");
  await expect(page.getByRole("button", { name: "Tiếp tục", exact: true })).toBeVisible();
});

test("writing practice checks only the word, shows samples and keeps progress", async ({ page }, info) => {
  await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1440, height: 900 });
  await page.goto(path);
  await page.getByRole("button", { name: "Luyện đặt câu", exact: true }).click();
  const input = page.getByRole("textbox", { name: "Câu của bạn" });
  await input.fill("I like cooking at home.");
  await page.getByRole("button", { name: "Xem câu mẫu", exact: true }).click();
  await expect(page.locator(".inline-error")).toContainText("có từ đích");
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`writing-${theme}.png`), fullPage: true });
  }
  const { questions } = (await readSnapshot(page)).session!;
  for (const question of questions) {
    await input.fill(`This is my sentence with ${question.answer as string}.`);
    await page.getByRole("button", { name: "Xem câu mẫu", exact: true }).click();
    await expect(page.locator(".context-models li")).toHaveCount(2);
    await page.getByRole("button", { name: "Tạm ổn", exact: true }).click();
    await page.getByRole("button", { name: "Tiếp theo", exact: true }).click();
  }
  await waitForResult(page);
  const after = await readSnapshot(page);
  expect(after.progress).toEqual({});
  expect(after.events.map((event) => event.contextEvidence?.type)).toEqual(Array(5).fill("self-written"));
  await page.getByRole("link", { name: "Quay lại bài học", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
});
