import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Chip, ExampleText, IconTile, SegmentedProgress, WeeklyDelta } from "./ui";

it("renders semantic colors and accessible segment labels", () => {
  expect(
    renderToStaticMarkup(
      h(
        "div",
        null,
        h(IconTile, { tone: "due", children: "Ôn" }),
        h(Chip, { tone: "danger", children: "sai 3 lần" }),
        h(SegmentedProgress, {
          segments: [
            { label: "Ôn", count: 2, tone: "due" },
            { label: "Mới", count: 0, tone: "accent" },
            { label: "Xong", count: 3, tone: "success" },
          ],
        }),
      ),
    ),
  ).toMatchInlineSnapshot(
    `"<div><span class="ui-icon-tile" data-tone="due" aria-hidden="true">Ôn</span><span class="ui-chip" data-tone="danger">sai 3 lần</span><span class="ui-segmented-progress"><span class="ui-segmented-track" aria-hidden="true"><span data-tone="due" style="flex-grow:2"></span><span data-tone="success" style="flex-grow:3"></span></span><span class="ui-progress-legend"><span data-tone="due"><i aria-hidden="true"></i>Ôn 2</span><span data-tone="accent"><i aria-hidden="true"></i>Mới 0</span><span data-tone="success"><i aria-hidden="true"></i>Xong 3</span></span></span></div>"`,
  );
});

it("highlights the exact word or phrase and gives changes a readable label", () => {
  expect(renderToStaticMarkup(h(ExampleText, { text: "A debt and several debts.", target: "debt" }))).toBe(
    'A <mark class="ui-example-target">debt</mark> and several debts.',
  );
  expect(
    renderToStaticMarkup(h(ExampleText, { text: "They agreed to abide by the rules.", target: "abide by" })),
  ).toContain(">abide by</mark>");
  expect(renderToStaticMarkup(h(WeeklyDelta, { count: 0, previous: 0 }))).toBe("");
  expect(renderToStaticMarkup(h(WeeklyDelta, { count: 8, previous: 10 }))).toContain("↓ 20%");
});
