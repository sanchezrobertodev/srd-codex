import { entry } from "./entries";
import type { CodexChapter } from "./route";

export interface Model {
  chapter: CodexChapter;
  id: string;
  // A shape shared by different Bestiary entries needs only one GLB.
  assetId: string;
  name: string;
  // Angles in degrees. Width is the minimum camera distance for a square viewport.
  facing: number;
  view: [azimuth: number, elevation: number, distance: number, width: number];
  detail: [target: [number, number, number], distance: number, width: number, azimuth: number, elevation: number];
}

function model(chapter: CodexChapter, id: string, view: Model["view"], detail: Model["detail"], facing = 0): Model {
  return { chapter, id, assetId: id, name: entry(chapter, id)!.name, view, detail, facing };
}

export const models = [
  model("bestiary", "ancient-red-dragon", [109, 6, 6.79, 7.8], [[0.57, 0.474, 0.049], 2.48, 2.6, 114, 3], 5),
  model("bestiary", "knight", [0, 8.5827, 7.8, 4.38], [[0.01, 0.68, 0.06], 2.84, 2.05, 5.7296, 3.4834], 116),
  model("bestiary", "wolf", [55, 6.4, 6.4, 6.32], [[0.825, 0.5, 0.087], 2.75, 2.21, 57, 3], -6),
  model("bestiary", "mimic", [49, 19, 8.34, 8.91], [[0.24, 0.294, -0.072], 4.68, 4.38, 52, 12]),
  model("bestiary", "goblin", [106, 6, 7.95, 8.7], [[0.245, 0.61, -0.265], 3.85, 4.82, 108, 5]),
  model("bestiary", "skeleton", [114, 7, 7.8, 5.55], [[0.16, 0.826, -0.25], 2.3, 1.96, 114, 4]),
  model("bestiary", "giant-rat", [64, 7, 6.04, 7.12], [[0.78, 0.14, -0.155], 3.28, 3.68, 62, 6]),
  model("bestiary", "brown-bear", [63, 5, 6.54, 6.3], [[0.74, 0.36, -0.066], 3.42, 3.55, 67, 5]),
  model("bestiary", "giant-spider", [114, 30, 7.77, 8.16], [[0.64, -0.068, -0.03], 3.34, 3.9, 112, 16]),
  model("bestiary", "owlbear", [71, 7, 8.08, 7.12], [[0.58, 0.55, -0.105], 3.8, 3.9, 77, 4]),
  model("bestiary", "bat", [65, 2, 5.08, 7.16], [[0.279, -0.159, -0.01], 1.96, 2.22, 69, 0]),
  model("bestiary", "boar", [44, 5, 5.48, 6.14], [[0.71, 0.155, -0.033], 3.05, 3.56, 59, 4]),
  model("bestiary", "tiger", [64, 5, 4.84, 5.28], [[0.664, 0.319, -0.015], 2.37, 2.56, 68, 3]),
  model("bestiary", "dire-wolf", [58, 5, 5.55, 6.85], [[0.726, 0.175, -0.04], 2.52, 2.74, 57, 3]),
  model("bestiary", "panther", [57, 5, 5.65, 6.24], [[0.729, 0.093, 0.038], 2.68, 2.9, 60, 3]),
  model("bestiary", "black-bear", [31, 4, 6.28, 6.37], [[0.215, 0.393, 0.757], 3.05, 3.33, 39, 2], 90),
  model("bestiary", "kobold", [79, 5, 8.08, 7.2], [[0.23, 0.704, -0.386], 3.32, 3.5, 87, 4]),
  model("bestiary", "orc", [51, 6, 8, 6.92], [[0.045, 0.817, 0.211], 2.68, 2.98, 65, 4]),
  model("bestiary", "hobgoblin", [72, 6, 8, 6.1], [[0.17, 0.844, -0.12], 2.43, 2.67, 74, 5]),
  model("bestiary", "bugbear", [58, 5, 8, 6.7], [[0.156, 0.754, -0.08], 2.62, 3.06, 62, 4]),
  model("bestiary", "gnoll", [65, 5, 8.1, 6.3], [[0.393, 0.785, -0.373], 2.84, 3.2, 78, 4]),
  model("bestiary", "bandit", [128, 5, 7.98, 6.25], [[0.102, 0.842, -0.06], 2.46, 2.73, 126, 3]),
  model("bestiary", "bandit-captain", [93, 7, 8.02, 7.58], [[0.225, 0.848, -0.095], 2.57, 2.7, 93, 1]),
  model("bestiary", "guard", [114, 6, 8, 4.57], [[0.052, 0.672, 0], 2.33, 2.21, 111, 3]),
  model("bestiary", "acolyte", [107, 5, 8, 4.29], [[-0.005, 0.776, 0.096], 2.36, 2.54, 105, 2]),
  model("bestiary", "cultist", [3, 4, 8, 5.8], [[0.198, 0.81, 0.105], 2.23, 2.42, 22, -4], 90),
  model("bestiary", "cult-fanatic", [24, 5, 8, 4.9], [[0.008, 0.724, 0.08], 2.12, 2.26, 20, -2], 90),
  model("bestiary", "priest", [45, 5, 8, 5.65], [[-0.002, 0.785, -0.069], 2.55, 2.66, 40, 1], 90),
  model("bestiary", "mage", [31, 6, 8, 5.24], [[-0.177, 0.675, 0.135], 3, 3.24, 35, 3], 90),
  model("bestiary", "archmage", [3, 5, 8, 5.24], [[-0.193, 0.667, 0.065], 3.1, 3.25, 12, 3], 90),
  model("bestiary", "druid", [38, 5, 8.06, 5.32], [[-0.179, 0.657, 0.097], 3.07, 3.25, 38, 3], 90),
  model("bestiary", "commoner", [38, 6, 8, 5.2], [[0.014, 0.8, -0.067], 2.43, 2.59, 41, 2], 90),
  model("bestiary", "noble", [25, 5, 8, 5.5], [[0.04, 0.805, -0.245], 2.46, 2.6, 15, 2], 90),
  model("bestiary", "scout", [17, 7, 8.2, 6.75], [[-0.055, 0.771, 0.028], 2.53, 2.65, 11, 1], 90),
  model("bestiary", "spy", [-4, 7, 8.15, 6.6], [[0.16, 0.785, 0.01], 2.46, 2.6, -5, 2], 90),
  model("bestiary", "thug", [38, 7, 8, 5.4], [[0.05, 0.805, -0.035], 2.44, 2.6, 37, 2], 90),
  model("bestiary", "veteran", [34, 4, 8.05, 7.15], [[-0.071, 0.8, -0.09], 2.5, 2.64, 25, 1], 90),
  model("bestiary", "tribal-warrior", [10, 7, 8.1, 4.85], [[0.038, 0.625, 0.04], 2.19, 2.29, 12, 2], 90),
  model("bestiary", "berserker", [60, 2, 8.15, 7.67], [[0.147, 0.625, -0.192], 2.47, 2.55, 74, 2]),
  model("bestiary", "assassin", [10, 4, 8.05, 6.05], [[0.043, 0.757, 0.089], 2.48, 2.62, 29, -5], 90),
  model("bestiary", "gladiator", [24, 5, 8.05, 5.65], [[-0.036, 0.725, 0.023], 2.72, 2.84, 25, 1], 90),
  model("bestiary", "grimlock", [58, 6, 8.16, 6.91], [[0.276, 0.725, 0.024], 3.12, 3.3, 72, -4]),
  model("bestiary", "duergar", [4, 4, 8.02, 7.75], [[0.08, 0.658, 0.071], 3.16, 3.39, 10, 1], 90),
  model("bestiary", "drow", [3, 6, 8.1, 7.4], [[0.025, 0.779, -0.052], 2.44, 2.64, 7, 1], 90),
  model("bestiary", "deep-gnome-svirfneblin", [-4, 6, 8.13, 6.9], [[0.154, 0.637, 0.221], 3.48, 3.69, 0, 0], 90),
  model("bestiary", "half-red-dragon-veteran", [24, 6, 8.1, 5.2], [[0.028, 0.771, 0.098], 2.74, 2.88, 21, 1], 90),
  model("bestiary", "lizardfolk", [2, 3, 7, 7.4], [[0.32, 0.516, 0.133], 2.72, 2.85, 12, 0], 90),
  model("bestiary", "merfolk", [21, 5, 8.08, 6.61], [[-0.185, 0.69, -0.069], 2.48, 2.66, 29, 0], 90),
  model("bestiary", "sahuagin", [48, 6, 8.08, 6.99], [[0.086, 0.602, -0.26], 3.36, 3.49, 60, 0], 90),
  model("bestiary", "merrow", [-25, 4, 7.43, 7.62], [[-0.15, 0.58, 0.12], 3.22, 3.4, -26, 0], 90),
  model("bestiary", "sea-hag", [3, 5, 8.08, 5.92], [[0.235, 0.71, 0.05], 2.94, 3.07, 15, 0], 90),
  model("bestiary", "chuul", [-15, 5, 7.45, 7.92], [[0.126, 0.406, 0.116], 4.05, 4.36, 1, 0], 90),
  model("bestiary", "aboleth", [5, 3, 7.98, 7.85], [[-0.43, 0.427, 0.329], 3.58, 3.71, -12, 0], 90),
  model("bestiary", "zombie", [-5, 2, 8.12, 5.42], [[-0.275, 0.765, 0.103], 2.58, 2.69, -2, -2], 90),
  model("bestiary", "ghoul", [9, 3, 8.2, 6.53], [[-0.251, 0.724, 0.48], 2.88, 3.04, 8, -5], 90),
  model("bestiary", "ghast", [-35, 5, 8.14, 6.27], [[0.099, 0.58, 0.356], 3.07, 3.2, -9, -2], 90),
  model("bestiary", "wight", [-23, 4, 8.08, 5.95], [[-0.121, 0.764, -0.062], 2.58, 2.72, -13, -1], 90),
  model("bestiary", "mummy", [-25, 4, 8.12, 5.78], [[-0.018, 0.758, 0.041], 2.68, 2.85, -11, -1], 90),
  model("bestiary", "mummy-lord", [10, 6, 8.1, 5.99], [[0.052, 0.707, 0.098], 2.57, 2.64, 14, 2], 90),
  model("bestiary", "lich", [31, 4, 8.12, 5.86], [[-0.043, 0.721, 0.151], 2.55, 2.65, 34, 1], 90),
  model("bestiary", "vampire-vampire", [-32, 5, 8.16, 5.77], [[0.035, 0.784, -0.021], 2.54, 2.71, -22, 1], 90),
  model("bestiary", "vampire-spawn", [-32, 3, 8.26, 5.95], [[0.053, 0.743, 0.37], 2.76, 2.86, -25, -3], 90),
  model("bestiary", "warhorse-skeleton", [-45, 4, 6.86, 7.04], [[-0.765, 0.56, 0], 2.64, 2.72, -41, 1], 90),
  model("bestiary", "ogre-zombie", [-14, 2, 7.16, 7.49], [[0.236, 0.72, 0.414], 2.55, 2.67, -12, -6], 90),
  model("bestiary", "minotaur-skeleton", [-27, 3, 8.05, 6.32], [[0.219, 0.594, 0.22], 3.55, 4.32, -32, -15], 90),
  model("armory", "longsword", [6, 5.9, 7.78, 7.25], [[-0.608, 0.585, 0.01], 3.33, 3.28, 14, 6.7]),
  model("armory", "shield", [9, 6.6, 7.8, 7.36], [[0, 0.012, 0.262], 3.45, 3.27, 26, 7.4]),
  model("armory", "potion-of-healing", [5, 8.9, 7.8, 5.43], [[0, -0.153, 0.18], 4.34, 4.41, 12, 13.2]),
  model("armory", "lantern-hooded", [17, 8.2, 7.84, 5.82], [[0, -0.23, 0.176], 4.35, 4.43, 11, 5.4]),
];

// Same illustrations in the Codex art manifest. Keep the page name and link for each form.
const variants = new Map([
  ["giant-rat-diseased", "giant-rat"],
  ["wererat-rat", "giant-rat"],
  ["werebear-bear", "brown-bear"],
  ["werewolf-wolf", "wolf"],
  ["vampire-bat", "bat"],
  ["wereboar-boar", "boar"],
  ["weretiger-tiger", "tiger"],
]);
export function findModel(chapter: CodexChapter, id: string) {
  const assetId = chapter === "bestiary" ? variants.get(id) ?? id : id;
  const asset = models.find(m => m.chapter === chapter && m.id === assetId);
  return asset && assetId !== id ? { ...asset, id, name: entry(chapter, id)!.name } : asset;
}

export function selectedModel(brew: { chapter: CodexChapter; art: string; model: string }) {
  return brew.model === "auto" ? findModel(brew.chapter, brew.art) : models.find((m) => m.id === brew.model);
}
