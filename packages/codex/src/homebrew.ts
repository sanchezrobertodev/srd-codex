import { cap, crLabel, entry, matchScore, ordinal } from "./entries";
import {
  alignmentFits,
  SPECS,
  type FilterState,
  COST_BANDS,
  WEIGHT_BANDS,
  KIND_ORDER,
  inBand,
  spellDamageTypes,
  spellSaves,
  castingKind,
} from "./filters";
import { CODEX_CHAPTERS, type CodexChapter } from "./route";

import { RARITIES } from "@dnd/shared";
import { models } from "./models";

export type Brew = {
  chapter: CodexChapter;
  id: string;
  name: string;
  art: string;
  model: string;
  fields: Record<string, string>;
};
export const kinds: Record<CodexChapter, string> = {
  bestiary: "Creature",
  spells: "Spell",
  armory: "Item",
  classes: "Class",
  races: "Race",
};

type Choice = { value: string; label: string };
export type Field = {
  key: string;
  label: string;
  initial?: string;
  hint?: string;
  options?: readonly Choice[];
  long?: boolean;
  bounds?: [number, number, number];
  ability?: boolean;
};
function select(key: string, label: string, initial: string, values: string[] | CodexChapter): Field {
  const options =
    typeof values === "string"
      ? SPECS[values].filters.find((d) => d.key === key)!.options
      : values.map((value) => ({ value, label: cap(value) }));
  return { key, label, initial, options };
}
const number = (key: string, label: string, initial: number, min: number, max: number, step = 1): Field => ({
  key,
  label,
  initial: String(initial),
  bounds: [min, max, step],
});
const line = (key: string, label: string, hint: string, initial = ""): Field => ({ key, label, hint, initial });
const prose = (key: string, label: string, hint: string): Field => ({ key, label, hint, long: true });
const description = prose("description", "Description", "What makes this entry unique?");
const yesNo = (key: string, label: string) => select(key, label, "no", ["no", "yes"]);
function optionalFilter(chapter: CodexChapter, key: string, label: string): Field {
  const field = select(key, label, "", chapter);
  return { ...field, options: [{ value: "", label: "Not specified" }, ...field.options!] };
}
const abilities = ["str", "dex", "con", "int", "wis", "cha"];
export const fields: Record<CodexChapter, Field[]> = {
  bestiary: [
    select("type", "Creature type", "beast", "bestiary"),
    select("size", "Size", "medium", "bestiary"),
    line("align", "Alignment", "Neutral good", "Unaligned"),
    {
      key: "cr",
      label: "Challenge rating",
      initial: "1",
      options: [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, i) => i + 1)].map((n) => ({
        value: String(n),
        label: crLabel(n),
      })),
    },
    number("ac", "Armor Class", 12, 0, 99),
    number("hp", "Hit points", 10, 1, 99999),
    line("speed", "Speed", "30 ft., fly 60 ft.", "30 ft."),
    line("dice", "Hit dice", "2d8 + 2"),
    ...abilities.map((key) => ({ ...number(key, key.toUpperCase(), 10, 1, 30), ability: true })),
    description,
    prose("traits", "Traits", "Keen Hearing. Advantage on checks that rely on hearing."),
    prose("actions", "Actions", "Bite. +4 to hit, reach 5 ft. Hit 7 (2d4 + 2) piercing damage."),
    prose("defenses", "Saves, skills & defenses", "Perception +3, resistance to fire…"),
    prose("senses", "Senses & languages", "Darkvision 60 ft., Common"),
    prose("reactions", "Reactions & legendary actions", "Describe each option and when it can be used."),
    optionalFilter("bestiary", "home", "Habitat"),
  ],
  spells: [
    select("lvl", "Level", "1", "spells"),
    select("school", "School", "evocation", "spells"),
    line("time", "Casting time", "1 bonus action", "1 action"),
    line("range", "Range", "Touch", "60 ft."),
    line("components", "Components", "V, S, M (a pearl)", "V, S"),
    line("duration", "Duration", "1 minute", "Instantaneous"),
    yesNo("conc", "Concentration"),
    yesNo("rit", "Ritual"),
    line("class", "Classes", "Bard, Wizard"),
    prose("description", "Spell effect", "What happens when you cast this spell?"),
    prose("higher", "At higher levels", "How does it scale?"),
  ],
  armory: [
    select("kind", "Kind", "gear", "armory"),
    line("type", "Item type", "Wondrous item, martial melee weapon…"),
    number("cost", "Cost (gp)", 1, 0, 100000000, 0.01),
    number("wt", "Weight (lb.)", 1, 0, 100000, 0.01),
    select("rarity", "Rarity", "common", "armory"),
    yesNo("attune", "Requires attunement"),
    description,
    prose("properties", "Properties & effects", "Describe damage, armor, charges or special abilities."),
  ],
  classes: [
    select("hd", "Hit die", "8", "classes"),
    select("prime", "Primary ability", "wis", "classes"),
    select("cast", "Spellcasting", "none", "classes"),
    line("saves", "Saving throws", "Wisdom, Charisma"),
    optionalFilter("classes", "pick", "Complexity"),
    description,
    prose("profs", "Proficiencies", "List armor, weapons, skills and tools."),
    prose("equipment", "Starting equipment", "What does a new character carry?"),
    prose("features", "Class features", "Give each feature a level, name and effect."),
  ],
  races: [
    select("size", "Size", "medium", "races"),
    number("speed", "Speed (ft.)", 30, 0, 1000),
    line("ability", "Ability bonuses", "+2 Wisdom, +1 Dexterity"),
    number("dv", "Darkvision (ft.)", 0, 0, 1000),
    line("languages", "Languages", "Common, Elvish"),
    optionalFilter("races", "pick", "Complexity"),
    description,
    prose("traits", "Traits", "Describe each trait and its effect."),
  ],
};
const examples: Record<CodexChapter, [string, string, Record<string, string>]> = {
  bestiary: [
    "Ember Wolf",
    "wolf",
    {
      align: "Neutral",
      cr: "2",
      ac: "14",
      hp: "39",
      dice: "6d8 + 12",
      speed: "40 ft.",
      str: "15",
      dex: "16",
      con: "14",
      int: "6",
      wis: "13",
      cha: "8",
      description: "Red sparks scatter from its paws. In winter, a pack can be tracked by the line of thawed earth it leaves behind.",
      traits: "Banked Heat. The wolf has resistance to fire damage.",
      actions:
        "Searing Bite. Melee Weapon Attack. +5 to hit, reach 5 ft., one target. Hit 8 (2d4 + 3) piercing damage plus 3 (1d6) fire damage.",
    },
  ],
  spells: [
    "Lantern Thread",
    "light",
    {
      school: "divination",
      duration: "10 minutes",
      conc: "yes",
      class: "Bard, Wizard",
      description:
        "A thread of pale light traces the path you walk. Only you and up to three creatures you choose can see it. The thread sheds dim light in a 5-foot radius.",
    },
  ],
  armory: [
    "Lantern of Lost Steps",
    "lantern-hooded",
    {
      kind: "magic",
      type: "Wondrous item",
      rarity: "uncommon",
      cost: "125",
      wt: "2",
      description: "A sliver of moonstone floats in the oil.",
      properties: "Once per dusk, the lantern reveals footprints left in the last hour within 30 feet. The tracks glow for 1 minute.",
    },
  ],
  classes: [
    "Waykeeper",
    "ranger",
    {
      hd: "10",
      saves: "Wisdom, Strength",
      description: "Waykeepers guard the paths between distant villages.",
      features: "Level 1 • Trail Sign. You can leave a hidden mark that allies who know your sign can spot from 30 feet away.",
    },
  ],
  races: [
    "Reedfolk",
    "halfling",
    {
      size: "small",
      speed: "25",
      languages: "Common, Sylvan",
      ability: "+2 Dexterity, +1 Wisdom",
      description: "Reedfolk weave floating settlements in the shallows.",
      traits: "Marsh Swimmer. You have a swimming speed of 30 feet.",
    },
  ],
};

export function makeBrew(chapter: CodexChapter, example = false): Brew {
  const [name, art, overrides] = examples[chapter];
  const values = Object.fromEntries(fields[chapter].map((f) => [f.key, f.initial ?? ""]));
  return {
    id: "",
    chapter,
    model: "auto",
    name: example ? name : "",
    art: example ? art : "",
    fields: example ? { ...values, ...overrides } : values,
  };
}
export function fieldText(f: Field, value: string) {
  return f.options?.find((o) => o.value === value)?.label ?? value;
}
export function summary(b: Brew) {
  const v = b.fields;
  switch (b.chapter) {
    case "bestiary":
      return `CR ${crLabel(Number(v.cr))} · ${cap(v.type!)}`;
    case "spells":
      return `${v.lvl === "0" ? "Cantrip" : ordinal(Number(v.lvl))} · ${cap(v.school!)}`;
    case "armory":
      return v.type && v.type.length <= 23 ? v.type : cap(v.kind!);
    case "classes":
      return `d${v.hd} · ${v.prime!.toUpperCase()}`;
    case "races":
      return `${cap(v.size!)} · ${v.speed} ft.`;
  }
}

// Homebrew lives in its own group, leaving the imported SRD arrays and IDs immutable.
export function filterBrews(all: Brew[], chapter: CodexChapter, state: FilterState): Brew[] {
  const found = all.filter((b) => {
    if (chapter !== b.chapter) return false;
    const v = b.fields;
    if (state.q.trim() && matchScore(b.name, state.q) < 0) return false;
    if (state.cr && (Number(v.cr) < state.cr[0] || Number(v.cr) > state.cr[1])) return false;
    return Object.entries(state.picks).every(
      ([key, picks]) =>
        !picks?.length ||
        picks.some((value) => {
          if (key === "align") return alignmentFits(v.align ?? "", value);
          if (key === "dv") return Number(v.dv) > 0 === (value === "yes");
          if (key === "class")
            return v.class
              ?.toLowerCase()
              .split(/[,\s]+/)
              .includes(value);
          if (key === "cast" && chapter === "spells") return castingKind({ castingTime: v.time! }) === value;
          if (key === "ability") return v.ability?.toLowerCase().includes(value);
          if (key === "dmg") return spellDamageTypes({ description: v.description! }).includes(value);
          if (key === "save") return spellSaves({ description: v.description! }).includes(value);
          if (key === "wt" || key === "cost") return inBand(key === "wt" ? WEIGHT_BANDS : COST_BANDS, value, Number(v[key]));
          if (chapter === "armory") {
            if (["attune", "rarity", "type"].includes(key) && v.kind !== "magic") return false;
            if (key === "prop") return v.kind === "weapon" && v.properties?.toLowerCase().includes(value);
            if (key === "cat" || key === "range") return v.type?.toLowerCase().split(/\s+/).includes(value);
          }
          return v[key]?.toLowerCase() === value.toLowerCase();
        }),
    );
  });
  const sort = state.sort === "level" ? "lvl" : state.sort === "weight" ? "wt" : state.sort;
  return found.sort((a, b) => {
    let order = 0;
    if (sort === "speed" || sort === "hd") order = Number(b.fields[sort]) - Number(a.fields[sort]);
    else if (["cr", "lvl", "wt", "cost"].includes(sort)) order = Number(a.fields[sort]) - Number(b.fields[sort]);
    else if (sort === "kind") order = KIND_ORDER[a.fields.kind!]! - KIND_ORDER[b.fields.kind!]!;
    else if (sort === "rarity") {
      const rank = (b: Brew) => (b.fields.kind === "magic" ? RARITIES.findIndex((r) => r === b.fields.rarity) : -1);
      order = rank(a) - rank(b);
    } else if (sort !== "name") order = (a.fields[sort] ?? "").localeCompare(b.fields[sort] ?? "");
    return order || a.name.localeCompare(b.name);
  });
}

export const storageKey = "srd-codex:homebrew:v1";
const invalid = "Choose a valid SRD Codex homebrew file.";
export function validateBrew(raw: unknown): Brew {
  if (!raw || typeof raw !== "object") throw Error(invalid);
  const { id, name, chapter, art, model = "auto", fields: values } = raw as Brew;
  if (
    !CODEX_CHAPTERS.some((c) => c.id === chapter) ||
    typeof id !== "string" ||
    !/^hb-[a-z0-9-]{1,64}$/.test(id) ||
    !values ||
    typeof values !== "object" ||
    typeof art !== "string"
  )
    throw Error(invalid);
  if (typeof name !== "string" || !name.trim() || name.length > 80) throw Error("Enter a name of up to 80 characters.");
  if (art && !entry(chapter, art) && !(art.length < 400000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(art)))
    throw Error("Choose a valid illustration.");
  if (model !== "auto" && model !== "" && !models.some((m) => m.id === model)) throw Error("Choose a valid 3D model.");
  const clean: Record<string, string> = {};
  for (const f of fields[chapter]) {
    const text = values[f.key] ?? (f.initial === "" && f.options ? "" : undefined);
    if (typeof text !== "string" || text.length > (f.long ? 12000 : 240)) throw Error(`Check the ${f.label} field.`);
    if (f.options && !f.options.some((o) => o.value === text)) throw Error(`Choose a valid ${f.label}.`);
    if (f.bounds) {
      const [min, max, step] = f.bounds;
      const n = Number(text);
      if (
        !/^(?:\d+|\d*\.\d+)$/.test(text.trim()) ||
        !Number.isFinite(n) ||
        n < min ||
        n > max ||
        Math.abs(n / step - Math.round(n / step)) > 0.00001
      )
        throw Error(`${f.label} must be between ${min} and ${max}.`);
    }
    clean[f.key] = f.bounds ? String(Number(text)) : text.trim();
  }
  return { id, chapter, name: name.trim(), art, model, fields: clean };
}

export function decodeBook(text: string): Brew[] {
  if (text.length > 6000000) throw Error("Use a homebrew file smaller than 6 MB.");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error(invalid);
  }
  if (data?.version !== 1 || !Array.isArray(data.entries) || data.entries.length > 500) throw Error(invalid);
  const entries = data.entries.map(validateBrew) as Brew[];
  if (new Set(entries.map((b) => b.id)).size !== entries.length) throw Error("The file contains duplicate entry IDs.");
  return entries;
}
export function encodeBook(entries: Brew[]) {
  if (entries.length > 500) throw Error("This collection can hold 500 entries.");
  return JSON.stringify({ version: 1, entries });
}
