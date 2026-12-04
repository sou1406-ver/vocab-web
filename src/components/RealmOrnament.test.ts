import { describe, expect, it } from "vitest";
import { ornamentPlacements } from "./RealmOrnament";
import { cultivationRealms } from "../domain/cultivation";

const clockwise = (angle: number) => ((angle % 360) + 360) % 360;

describe("realm ornaments", () => {
  it("leave the newcomer frame plain and decorate every later realm", () => {
    expect(ornamentPlacements(0)).toHaveLength(0);
    for (let realm = 1; realm < cultivationRealms.length; realm++)
      expect(ornamentPlacements(realm).length).toBeGreaterThan(0);
  });
  it("never cover the realm badge in the lower right", () => {
    for (let realm = 0; realm < cultivationRealms.length; realm++)
      for (const [, angle] of ornamentPlacements(realm))
        expect(clockwise(angle) > 100 && clockwise(angle) < 170, `realm ${realm} at ${angle}°`).toBe(false);
  });
  it("add a detail at every promotion, including across materials", () => {
    for (let realm = 1; realm < cultivationRealms.length; realm++) {
      expect(ornamentPlacements(realm).length).toBeGreaterThan(ornamentPlacements(realm - 1).length);
    }
  });
  it("reserve the crown for the highest realm", () => {
    const crowned = cultivationRealms.flatMap(({ name }, index) =>
      ornamentPlacements(index).some(([motif]) => motif === "crown") ? [name] : [],
    );
    expect(crowned).toEqual(["Tiên Đế"]);
  });
});
