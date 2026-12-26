import { expect, test } from "@playwright/test";

test("lesson details keep the Lessons navigation item selected", async ({ page }, { project }) => {
  const mobile = project.name === "mobile";
  await page.goto("/books/toeic-600/lessons/1");
  const navigation = page.getByRole("navigation", {
    name: mobile ? "Điều hướng trên điện thoại" : "Điều hướng chính",
  });
  await expect(navigation.getByRole("link", { name: "Bài học", exact: true })).toHaveAttribute("aria-current", "page");

  if (mobile) {
    const lookup = page.getByRole("button", { name: "Tra từ", exact: true });
    const theme = page.getByRole("button", { name: "Đổi giao diện sáng tối", exact: true });
    for (const button of [lookup, theme]) {
      await expect(button).toHaveCSS("width", "44px");
      await expect(button).toHaveCSS("height", "44px");
    }
    await lookup.tap();
    await expect(page.getByRole("dialog", { name: "Tra từ" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(lookup).toBeFocused();
  }
});

test("mobile Library keeps scrolled rows between its fixed controls", async ({ page }, { project }) => {
  test.skip(project.name !== "mobile", "Only mobile has both a sticky toolbar and fixed bottom navigation.");
  await page.goto("/library");
  await expect(page.getByRole("searchbox")).toHaveCSS("font-size", "16px");
  const row = page.locator(".library-row").nth(7);
  await expect(row).toBeVisible();
  const clearance = await row.evaluate((element) => {
    const toolbar = document.querySelector(".library-tools")!;
    const navigation = document.querySelector(".mobile-nav")!;
    element.scrollIntoView({ block: "start", behavior: "instant" });
    const above = element.getBoundingClientRect().top - toolbar.getBoundingClientRect().bottom;
    element.scrollIntoView({ block: "end", behavior: "instant" });
    const below = navigation.getBoundingClientRect().top - element.getBoundingClientRect().bottom;
    return { above, below };
  });
  expect(clearance.above).toBeGreaterThanOrEqual(0);
  expect(clearance.below).toBeGreaterThanOrEqual(0);

  await row.evaluate((element) => {
    element.querySelector<HTMLElement>(".library-row-open")!.focus({ preventScroll: true });
    const top = element.getBoundingClientRect().bottom - window.innerHeight;
    window.scrollBy({ top, behavior: "instant" });
  });
  await page.keyboard.press("Tab");
  await expect
    .poll(() =>
      row.evaluate((element) => {
        const focused = document.activeElement!;
        const navigation = document.querySelector(".mobile-nav")!;
        return (
          element.contains(focused) && focused.getBoundingClientRect().bottom <= navigation.getBoundingClientRect().top
        );
      }),
    )
    .toBe(true);
});

test("the phone menu leads straight to the ranking and every label fits", async ({ page }, { project }) => {
  test.skip(project.name !== "mobile", "The desktop menu lists every page.");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const navigation = page.getByRole("navigation", { name: "Điều hướng trên điện thoại" });
  const labels = navigation.locator("a span");
  await expect(labels).toHaveText(["Hôm nay", "Bài học", "Luyện tập", "Thư viện", "Kiến thức", "Xếp hạng"]);
  const spills = await labels.evaluateAll((items) =>
    items.filter((item) => item.getBoundingClientRect().width > item.parentElement!.getBoundingClientRect().width),
  );
  expect(spills).toHaveLength(0);
  await navigation.getByRole("link", { name: "Xếp hạng" }).tap();
  await expect(page.getByRole("heading", { name: "Bảng xếp hạng" })).toBeVisible();
});
