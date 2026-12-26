import { expect, test, type Page } from "@playwright/test";
import { scanAccessibility, setTheme, waitForSaved } from "./app-ready";
import { mockSpeech, readSnapshot, speechLog } from "./speech-mock";

const hint = (page: Page, step = "") => page.getByRole("button", { name: new RegExp(`^Gợi ý: ${step}`) });

async function startRecall(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await page.getByRole("button", { name: "Đã xem, thử nhớ lại" }).click();
  await page.getByRole("button", { name: "Chưa nhớ, xem đáp án" }).click();
  await page.getByRole("button", { name: "Từ tiếp theo" }).click();
  await page.getByRole("button", { name: "Đã xem, thử nhớ lại" }).click();
  await expect(page.getByRole("textbox", { name: "Đáp án của bạn" })).toBeVisible();
  return readSnapshot(page);
}

test("saves the exact masked example, restores it and keeps the first semantic cue free", async ({ page }) => {
  test.setTimeout(120000);
  await mockSpeech(page);
  const initial = await startRecall(page);
  const active = initial.session!;
  const answer = active.questions[active.index].answer as string;
  await expect(hint(page)).toHaveText("Gợi ý: xem câu ví dụ");
  await hint(page).click();
  const cue = page.locator(".study-hint-cues dd");
  await expect(cue).toContainText("___");
  const used = (await cue.textContent())!;
  expect(used.toLowerCase()).not.toContain(answer.toLowerCase());
  expect((await readSnapshot(page)).session!.hints).toEqual([{ kind: "example", value: used }]);
  await page.reload();
  await expect(cue).toHaveText(used);
  // Letters within the allowance come next, still free, and only then the hints that cost.
  await expect(hint(page)).toHaveText("Gợi ý: mở thêm một chữ");
  for (const width of [1440, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"] as const) {
      await setTheme(page, theme);
      expect((await scanAccessibility(page)).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
  const input = page.getByRole("textbox", { name: "Đáp án của bạn" });
  await input.fill(answer);
  await input.press("Enter");
  await expect(cue).toHaveText(used);
  expect((await readSnapshot(page)).events.at(-1)).toMatchObject({
    correct: true,
    assisted: false,
    scoringVersion: 6,
    hintKinds: ["example"],
  });
  await page.getByRole("button", { name: "Từ tiếp theo" }).click();
  await expect(cue).toHaveCount(0);
  expect((await readSnapshot(page)).session!.hints).toEqual([]);
});

test("each press gives a clearer hint and warns before the one that counts as a miss", async ({ page }, info) => {
  await mockSpeech(page);
  const initial = await startRecall(page);
  const question = initial.session!.questions[initial.session!.index];
  const before = (await speechLog(page)).length;
  for (let press = 0; press < 12 && !(await hint(page, "nghe phát âm").count()); press++) {
    await expect(hint(page)).not.toContainText("tính là chưa nhớ");
    const used = (await readSnapshot(page)).session!.hints?.length ?? 0;
    await hint(page).click();
    await expect.poll(async () => (await readSnapshot(page)).session!.hints?.length).toBe(used + 1);
    if (await hint(page).getByText("tính là chưa nhớ").count()) break;
  }
  const { hints, revealed } = (await readSnapshot(page)).session!;
  expect(hints![0].kind).toBe("example");
  expect(revealed).toEqual(revealed!.map((_, index) => index));
  await expect(hint(page)).toContainText("Dùng thì tính là chưa nhớ");
  expect(await speechLog(page)).toHaveLength(before);
  for (let press = 0; press < 4 && !(await hint(page, "nghe phát âm").count()); press++) await hint(page).click();
  await hint(page, "nghe phát âm").click();
  await expect.poll(async () => (await speechLog(page)).length).toBe(before + 1);
  expect((await speechLog(page)).at(-1)?.text).toBe(question.answer);
  await page.reload();
  await expect(page.getByRole("button", { name: "Nghe lại gợi ý phát âm" })).toBeVisible();
  expect(await speechLog(page)).toEqual([]);
  const input = page.getByRole("textbox", { name: "Đáp án của bạn" });
  await input.fill(question.answer as string);
  await input.press("Enter");
  await expect(page.getByText("Gặp lại thêm một lần nhé.")).toBeVisible();
  await expect(page.locator(".answer-feedback.is-assisted")).toContainText("Đáp án khớp.");
  expect((await readSnapshot(page)).events.at(-1)).toMatchObject({
    correct: false,
    assisted: true,
    hintKinds: expect.arrayContaining(["example", "pronunciation"]),
  });
  if (info.project.name === "mobile") await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    const feedback = page.locator(".answer-feedback.is-assisted");
    await feedback.scrollIntoViewIfNeeded();
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`assisted-answer-${theme}.png`) });
  }
});

test("elimination warns first, keeps two wrong choices disabled across reload and blocks their shortcuts", async ({
  page,
}) => {
  await mockSpeech(page);
  await page.goto("/books/toeic-600/lessons/1");
  await page.getByRole("button", { name: "Nghe chọn từ", exact: true }).click();
  const initial = await readSnapshot(page);
  const question = initial.session!.questions[0];
  if (question.kind !== "listen-choice") throw new Error("Expected a listening choice");
  const options = page.locator(".answer-option");
  await expect(hint(page)).toHaveText("Gợi ý: bỏ hai đáp án saiDùng thì tính là chưa nhớ");
  await hint(page).click();
  await expect(page.locator(".eliminated-option")).toHaveCount(2);
  const saved = await readSnapshot(page);
  expect(saved.session!.questions[0]).toEqual(question);
  expect(saved.session!.hints).toHaveLength(1);
  const removed = saved.session!.hints![0];
  if (removed.kind !== "eliminate") throw new Error("Expected an elimination hint");
  expect(new Set(removed.value).size).toBe(2);
  expect(removed.value).not.toContain(question.answer);
  await waitForSaved(page);
  await page.reload();
  await expect(page.locator(".eliminated-option")).toHaveCount(2);
  for (const removedOption of removed.value) {
    const index = question.options.indexOf(removedOption);
    await expect(options.nth(index)).toBeDisabled();
    await page.keyboard.press(String(index + 1));
    await page.keyboard.press(String.fromCharCode(65 + index));
  }
  const correctIndex = question.options.indexOf(question.answer);
  await expect(options.nth(correctIndex)).toBeEnabled();
  expect((await readSnapshot(page)).events).toEqual([]);
  await options.nth(correctIndex).click();
  await expect(page.getByText("Gặp lại thêm một lần nhé.")).toBeVisible();
  const answered = await readSnapshot(page);
  expect(answered.events.at(-1)).toMatchObject({
    correct: false,
    assisted: true,
    scoringVersion: 6,
    hintKinds: ["eliminate"],
  });
  expect(answered.progress).toEqual(initial.progress);
});
