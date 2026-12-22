import { describe, expect, it } from "vitest";
import { MONSTERS, RACES } from "@dnd/data";
import { models } from "./models";
import { characterHeights, estimatedHeight, measurePlate } from "./scale";

describe("size comparison", () => {
  it("offers every race and uses the requested human reference", () => {
    expect(Object.keys(characterHeights).sort()).toEqual(RACES.map(r => r.id).sort());
    expect(characterHeights.human).toBe(1.8);
  });

  it("gives each creature and every gallery model a height, independent of combat space", () => {
    for (const m of MONSTERS) expect(estimatedHeight("bestiary", m.id), m.id).toBeGreaterThan(0);
    for (const m of models) expect(estimatedHeight(m.chapter, m.id), m.id).toBeGreaterThan(0);
    expect(estimatedHeight("bestiary", "wereboar-boar")).toBe(estimatedHeight("bestiary", "boar"));
    expect(estimatedHeight("bestiary", "vampire-bat")).toBe(estimatedHeight("bestiary", "bat"));
    expect(estimatedHeight("bestiary", "weretiger-tiger")).toBe(estimatedHeight("bestiary", "tiger"));
    expect(estimatedHeight("spells", "shield")).toBeUndefined();
  });

  it("fits both silhouettes without changing their relative height on a narrow screen", () => {
    for (const [w, h] of [[240, 380], [880, 440]] as const) {
      for (const b of [0.03, 0.18, 1.8, 3.25, 12, 50]) {
        const { px, gap, ticks } = measurePlate(w, h, 1.8, b, 0.5, 1.6);
        expect(px).toBeGreaterThan(0);
        expect(px * (0.9 + 1.6 * b) + gap).toBeLessThanOrEqual(w + 0.001);
        expect(px * Math.max(1.8, b)).toBeLessThanOrEqual(h + 0.001);
        expect(ticks.every(n => n * px <= h + 0.001)).toBe(true);
      }
    }
  });
});
