import { describe, expect, it } from "vitest";
import { costLabel, entry } from "./entries";
import { emptyFilters, SPECS } from "./filters";
import { decodeBook, encodeBook, filterBrews, makeBrew, validateBrew } from "./homebrew";
import { findModel, models, selectedModel } from "./models";
import { CODEX_CHAPTERS, type CodexChapter } from "./route";

const example = (chapter: CodexChapter) => ({ ...makeBrew(chapter, true), id: "hb-" + chapter });
const wolf = example("bestiary");

describe("Homebrew collection", () => {
  for (const { id } of CODEX_CHAPTERS) {
    it(`round-trips the ${id} example without adding to the SRD`, () => {
      const item = example(id);
      expect(decodeBook(encodeBook([item]))).toEqual([item]);
      expect(entry(id, item.id)).toBeFalsy();
      expect(filterBrews([item], id, emptyFilters(SPECS[id]))).toEqual([item]);
    });
  }
  it("uses local miniatures only and allows a different illustration", () => {
    expect(selectedModel(wolf)?.id).toBe("wolf");
    expect(selectedModel({ ...wolf, model: "" })).toBeUndefined();
    for (const model of models) {
      const item = validateBrew({ ...example("spells"), model: model.id });
      expect(selectedModel(item)).toBe(model);
    }
    expect(() => validateBrew({ ...wolf, model: "../other" })).toThrow();
    expect(() => validateBrew({ ...wolf, art: "https://example.org/image.png" })).toThrow();
    expect(() => validateBrew({ ...wolf, art: "data:image/svg+xml;base64,AAAA" })).toThrow();
  });
  it("shares the illustrated creature mesh without changing a variant's page", () => {
    for (const [id, assetId] of [
      ["werewolf-wolf", "wolf"], ["wererat-rat", "giant-rat"],
      ["giant-rat-diseased", "giant-rat"], ["werebear-bear", "brown-bear"],
      ["vampire-bat", "bat"], ["wereboar-boar", "boar"], ["weretiger-tiger", "tiger"],
    ] as const) {
      const model = findModel("bestiary", id);
      expect(model).toMatchObject({ id, assetId, name: entry("bestiary", id)!.name });
      expect(model?.view).toEqual(findModel("bestiary", assetId)?.view);
      expect(findModel("armory", id)).toBeUndefined();
    }
  });
  it("keeps invalid collections out of storage", () => {
    expect(() => decodeBook("invalid")).toThrow();
    expect(() => decodeBook('{"version":9,"entries":[]}')).toThrow();
    expect(() => decodeBook(encodeBook([wolf, wolf]))).toThrow(/duplicate/);
    expect(() => encodeBook(Array(501).fill(wolf))).toThrow();
    for (const patch of [{ id: "wolf" }, { chapter: "other" }, { name: " " }, { name: "X".repeat(81) }, { fields: null }]) {
      expect(() => validateBrew({ ...wolf, ...patch })).toThrow();
    }
    for (const change of [
      { str: "-2" },
      { wis: "2.5" },
      { cr: "0.03" },
      { size: "invalid" },
      { hp: "0x30" },
      { actions: "X".repeat(12001) },
    ]) {
      expect(() => validateBrew({ ...wolf, fields: { ...wolf.fields, ...change } })).toThrow();
    }
  });
  it("filters creatures by name, CR and type across a mixed book", () => {
    const mixed = [wolf, example("races")];
    const state = emptyFilters(SPECS.bestiary);
    expect(filterBrews(mixed, "bestiary", { ...state, q: "wolf", cr: [1, 2], picks: { type: ["beast"] } })).toEqual([wolf]);
    expect(filterBrews(mixed, "bestiary", { ...state, cr: [3, 7] })).toEqual([]);
    expect(filterBrews(mixed, "bestiary", { ...state, picks: { type: ["dragon"] } })).toEqual([]);
  });
  it("supports class lists, concentration, magic items and race abilities", () => {
    for (const [chapter, key, value] of [
      ["spells", "class", "wizard"],
      ["spells", "conc", "yes"],
      ["armory", "kind", "magic"],
      ["races", "ability", "dex"],
      ["classes", "hd", "10"],
    ] as const) {
      const b = example(chapter);
      expect(filterBrews([b], chapter, { ...emptyFilters(SPECS[chapter]), picks: { [key]: [value] } })).toEqual([b]);
    }
  });
  it("uses the same damage, save and casting-time filters as the spellbook", () => {
    const spell = example("spells");
    spell.fields.description = "Make a Dexterity saving throw or take 2d6 fire damage.";
    const state = emptyFilters(SPECS.spells);
    expect(filterBrews([spell], "spells", { ...state, picks: { cast: ["action"], dmg: ["fire"], save: ["dex"] } })).toEqual([spell]);
    expect(filterBrews([spell], "spells", { ...state, picks: { save: ["con"] } })).toEqual([]);
    expect(filterBrews([spell], "spells", { ...state, picks: { dmg: ["cold"] } })).toEqual([]);
  });
  it("keeps fractional prices accurate to one copper piece", () => {
    expect(costLabel(0.15)).toBe("15 cp");
    expect(costLabel(0.3)).toBe("3 sp");
    const b = example("armory");
    const cheap = { ...b, id: "hb-low", fields: { ...b.fields, cost: "0.09" } };
    const other = { ...b, id: "hb-high", fields: { ...b.fields, cost: "0.2" } };
    expect(filterBrews([other, cheap], "armory", { ...emptyFilters(SPECS.armory), sort: "cost" })).toEqual([cheap, other]);
  });
});
