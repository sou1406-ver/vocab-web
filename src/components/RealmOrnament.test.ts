import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cultivationRealms } from "../domain/cultivation";
import { RealmOrnament } from "./RealmOrnament";

const drawn = cultivationRealms.map((_, realm) => renderToStaticMarkup(createElement(RealmOrnament, { realm })));

describe("realm frames", () => {
  it("draws a different frame for every realm", () => {
    expect(drawn.every(Boolean)).toBe(true);
    expect(new Set(drawn).size).toBe(cultivationRealms.length);
  });
  it("reserves the crown for the highest realm", () => {
    const crowned = cultivationRealms.filter((_, realm) => drawn[realm].includes("realm-crown"));
    expect(crowned.map(({ name }) => name)).toEqual(["Tiên Đế"]);
  });
});
