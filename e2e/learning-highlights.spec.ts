import { expect, test, type Page } from "@playwright/test";
import { scanAccessibility, setTheme } from "./app-ready";
import { mockSpeech, readSnapshot, speechLog } from "./speech-mock";
import type { Snapshot } from "../src/domain/types";

const fullPageOptions = {
  fullPage: true,
  style: "body { position: relative; } .mobile-nav { position: absolute; } .skip-link { visibility: hidden; }",
};

async function capture(page: Page, path: string) {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.screenshot({ path, ...fullPageOptions });
}

async function writeSnapshot(page: Page, snapshot: Snapshot) {
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("vocab-learn-v2", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("snapshots", "readwrite");
          tx.objectStore("snapshots").put(value, "guest");
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    snapshot,
  );
}

test("daily word follows Vietnam midnight and Progress displays the vocabulary map and 12 weeks", async ({
  page,
}, info) => {
  const width = info.project.name === "mobile" ? 390 : 1366;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 920 });
  await mockSpeech(page);
  const at = Date.parse("2026-12-03T16:55:00Z");
  await page.clock.setFixedTime(at);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lưu tuỳ chọn", exact: true }).click();
  const seed = await readSnapshot(page);
  await page.goto("/lessons");
  const dots = page.locator(".lessons-entries .lessons-dot");
  await expect(dots).toHaveCount(60);
  const ids = await dots.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-word-id")!));
  const originalDue = ids[12];
  const nextDue = ids[13];
  const day = (timestamp: number) =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: seed.settings.timezone }).format(timestamp);
  for (const [index, id] of ids.slice(0, 15).entries()) {
    seed.progress[id] = {
      startedAt: index < 2 ? at : at - 86400000,
      startedDay: day(index < 2 ? at : at - 86400000),
      tested: true,
      box: 2,
      dueAt: id === originalDue ? at - 60000 : at + (3 + (index % 4)) * 86400000,
      correct: 1,
      incorrect: 0,
      policyVersion: 1,
    };
  }
  for (let offset = 0; offset < 78; offset++) {
    const count = [0, 4, 0, 1, 7, 0, 12][(offset + Math.floor(offset / 7)) % 7];
    const when = at - offset * 86400000;
    for (let index = 0; index < count; index++) {
      seed.events.push({
        id: `sample-${offset}:${index}`,
        sessionId: `sample-${offset}`,
        wordId: ids[index],
        at: when,
        day: day(when),
        correct: true,
        assisted: false,
        mode: "practice",
        questionKind: index % 2 === 0 ? "meaning" : "recall",
      });
    }
  }
  for (const [index, questionKind] of (["meaning", "recall"] as const).entries()) {
    seed.events.push({
      id: `skills:${index}`,
      sessionId: "skills",
      wordId: ids[index],
      at,
      day: day(at),
      correct: true,
      assisted: false,
      mode: "learn",
      questionKind,
    });
  }
  await writeSnapshot(page, seed);
  await page.goto("/");
  await expect(page.locator(".today-practice-grid button")).toHaveCount(4);
  await expect(page.locator(".today-page .eyebrow")).toHaveCount(0);
  await page.goto("/knowledge");
  const card = page.getByRole("region", { name: "Từ của hôm nay" });
  await expect(card.locator(".daily-word-term")).toBeVisible();
  const word = await card.locator(".daily-word-term").innerText();
  expect(originalDue.startsWith(`${word.toLowerCase().replaceAll(" ", "-")}-`)).toBe(true);
  await card.getByRole("button", { name: /^Nghe phát âm/ }).click();
  expect(await speechLog(page)).toEqual([expect.objectContaining({ text: word })]);
  await expect(card.locator(".daily-word-example p")).toHaveCount(2);

  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    await capture(page, info.outputPath(`today-${width}-${theme}.png`));
  }

  const updated = await readSnapshot(page);
  updated.progress[originalDue].dueAt = at + 86400000;
  updated.progress[nextDue].dueAt = at - 1;
  await writeSnapshot(page, updated);
  await page.reload();
  await expect(card.locator(".daily-word-term")).toHaveText(word);
  await page.clock.setFixedTime(at + 6 * 60000);
  await page.reload();
  await expect(card.locator(".daily-word-term")).not.toHaveText(word);

  await page.goto("/progress");
  await expect(page.locator(".progress-words-count")).toHaveText("15/600 từ đã học");
  await expect(page.getByRole("list", { name: "Vốn từ theo mức nhớ" })).toContainText("0 nhớ ổn định");
  await expect(page.locator(".progress-accuracy")).toContainText("100%");
  await page.getByText("Xem chi tiết", { exact: false }).click();
  await expect(page.getByRole("heading", { name: "Những từ cần thêm thời gian" })).toHaveCount(0);
  const forecast = page.getByRole("region", { name: "7 ngày tới" });
  await expect(forecast.getByRole("listitem")).toHaveCount(7);
  await expect(forecast).toContainText("Tuần tới cần ôn 15 từ, khoảng 1 phút/ngày.");
  const skills = page.getByRole("region", { name: "Kỹ năng", exact: true });
  await expect(skills.getByRole("img", { name: /^Nhận ra · Bậc 1: 1/ })).toBeVisible();
  await expect(skills.getByRole("img", { name: /^Tự nhớ · Bậc 1: 1/ })).toBeVisible();
  await expect(skills.getByText("100% đúng trong 30 ngày", { exact: true })).toHaveCount(2);
  await expect(page.locator(".exercise-result-card")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Nhịp học 7 ngày" })).toHaveCount(0);
  const map = page.getByRole("region", { name: "Bản đồ 600 từ" });
  await expect(map.getByRole("link")).toHaveCount(50);
  const groups = map.locator(".vocabulary-map-groups");
  await expect(groups.locator(".lessons-dot")).toHaveCount(600);
  await expect
    .poll(() => groups.evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length))
    .toBe(width === 390 ? 2 : 5);
  await expect(map.getByRole("list", { name: "Trạng thái từ" })).toBeVisible();
  const first = map.getByRole("link", { name: /Contracts/ });
  await first.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(first.locator(".vocabulary-map-lesson")).toHaveCSS("clip-path", "none");
  await expect(first).toHaveAttribute("href", "/books/toeic-600/lessons/1");
  const calendar = page.getByRole("region", { name: "Nhịp học 12 tuần" });
  await expect(calendar.locator("li")).toHaveCount(84);
  await expect(calendar.locator(".activity-calendar-months span")).toHaveCount(4);
  await expect(calendar.locator("li").first()).toHaveCSS("width", "18px");
  const trailingGap = await calendar.locator("li").evaluateAll((cells) => {
    return cells[77].parentElement!.getBoundingClientRect().right - cells[77].getBoundingClientRect().right;
  });
  expect(trailingGap).toBeLessThan(20);
  for (let level = 1; level <= 4; level++)
    await expect(calendar.locator(`li[data-level="${level}"]`).first()).toBeVisible();
  for (const theme of ["light", "dark"] as const) {
    await setTheme(page, theme);
    expect((await scanAccessibility(page)).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await capture(page, info.outputPath(`progress-${width}-${theme}.png`));
  }
});
