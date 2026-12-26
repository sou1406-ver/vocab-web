import { expect, test, type Page } from "@playwright/test";
import beginnerClips from "../content/books/mat-goc/clips.json" with { type: "json" };
import toeicClips from "../content/books/toeic-600/clips.json" with { type: "json" };
import reviews from "../content/books/toeic-600/review-sentences.json" with { type: "json" };
import { scanAccessibility, setTheme, waitForResult } from "./app-ready";
import { mockSpeech, readSnapshot } from "./speech-mock";

const clips = [...toeicClips, ...beginnerClips];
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

// "least" is how many of the first five words must have a film moment.
for (const [lesson, least, book = "toeic-600"] of [
  [24, 3],
  [31, 1],
  [32, 3],
  [40, 2],
  [42, 2],
  [27, 1],
  [49, 1],
  [1, 2, "mat-goc"],
  [9, 3, "mat-goc"],
] as [number, number, string?][])
  test(`${book} lesson ${lesson} opens with guessing from the film`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await mockYouTube(page);
    await mockSpeech(page);
    await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1440, height: 900 });
    await page.goto(`/books/${book}/lessons/${lesson}`);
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
      else if (step.kind === "choose" || step.kind === "hear") {
        await page.locator(".answer-option").filter({ hasText: step.answer }).first().click();
        await next.click();
      } else break;
    }
    expect(shown).toBeGreaterThanOrEqual(least);
    await page.getByRole("button", { name: "Kết thúc tại đây", exact: true }).click();
  });

test("the guess still works from the line when YouTube cannot open", async ({ page }) => {
  await page.route("https://www.youtube.com/**", (route) => route.abort());
  await page.goto(path);
  await page.getByRole("button", { name: "Học 5 từ tiếp theo", exact: true }).click();
  const flow = (await readSnapshot(page)).session!.learnFlow!;
  for (const step of flow.steps) {
    if (step.kind === "guess" && clips.some(({ wordId }) => wordId === step.wordId)) break;
    if (step.kind === "guess" || step.kind === "choose" || step.kind === "hear")
      await page.locator(".answer-option").first().click();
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

test("the next review shows a sentence the lesson did not use", async ({ page }, info) => {
  await page.setViewportSize({ width: info.project.name === "mobile" ? 390 : 1440, height: 900 });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  const snapshot = await readSnapshot(page);
  const ids = ["forget-32", "remind-32", "judge-32"];
  const at = Date.now();
  for (const id of ids)
    snapshot.progress[id] = {
      startedAt: at - 86_400_000,
      startedDay: "2026-12-01",
      tested: true,
      box: 1,
      dueAt: at - 1000,
      correct: 1,
      incorrect: 0,
      policyVersion: 1,
    };
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("vocab-learn-v2", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("snapshots", "readwrite");
          tx.objectStore("snapshots").put(value, "guest");
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    snapshot,
  );
  await page.goto("/");
  await page.reload();
  await page.getByRole("button", { name: /^Ôn từ đến hạn/ }).click();
  await expect(page).toHaveURL(/\/study/);
  const { questions } = (await readSnapshot(page)).session!;
  expect(questions.map(({ wordId }) => wordId).sort()).toEqual([...ids].sort());
  for (const [index, question] of questions.entries()) {
    const { en, vi } = reviews.find(({ wordId }) => wordId === question.wordId)!.sentences[0];
    const prompt = page.locator(".question-prompt");
    if (question.kind === "meaning") {
      await expect(prompt).toContainText(en);
      if (!index) await page.screenshot({ path: info.outputPath("review.png"), fullPage: true });
      await page
        .locator(".answer-option")
        .filter({ hasText: question.answer as string })
        .click();
    } else {
      expect(question).toMatchObject({ kind: "cloze", prompt: en.replace(question.answer as string, "________") });
      await page.getByRole("textbox", { name: "Đáp án của bạn", exact: true }).fill(question.answer as string);
      await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    }
    await expect(page.getByText(vi, { exact: true })).toBeVisible();
    if (!index) await page.screenshot({ path: info.outputPath("review-answer.png"), fullPage: true });
    await page.getByRole("button", { name: /^(Từ tiếp theo|Xem kết quả)/ }).click();
  }
  await waitForResult(page);
  const after = await readSnapshot(page);
  for (const id of ids) expect(after.progress[id].dueAt).toBeGreaterThan(at);
});
