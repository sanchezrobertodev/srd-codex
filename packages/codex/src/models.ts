import { entry } from "./entries";
import type { CodexChapter } from "./route";

export interface Model {
  chapter: CodexChapter;
  id: string;
  name: string;
  // Angles in degrees. Width is the minimum camera distance for a square viewport.
  facing: number;
  view: [azimuth: number, elevation: number, distance: number, width: number];
  detail: [target: [number, number, number], distance: number, width: number, azimuth: number, elevation: number];
}

function model(chapter: CodexChapter, id: string, view: Model["view"], detail: Model["detail"], facing = 0): Model {
  return { chapter, id, name: entry(chapter, id)!.name, view, detail, facing };
}

export const models = [
  model("bestiary", "ancient-red-dragon", [109, 6, 6.79, 7.8], [[0.57, 0.474, 0.049], 2.48, 2.6, 114, 3], 5),
  model("bestiary", "knight", [0, 8.5827, 7.8, 4.38], [[0.01, 0.68, 0.06], 2.84, 2.05, 5.7296, 3.4834], 116),
  model("bestiary", "wolf", [55, 6.4, 6.4, 6.32], [[0.825, 0.5, 0.087], 2.75, 2.21, 57, 3], -6),
  model("bestiary", "mimic", [49, 19, 8.34, 8.91], [[0.24, 0.294, -0.072], 4.68, 4.38, 52, 12]),
  model("armory", "longsword", [6, 5.9, 7.78, 7.25], [[-0.608, 0.585, 0.01], 3.33, 3.28, 14, 6.7]),
  model("armory", "shield", [9, 6.6, 7.8, 7.36], [[0, 0.012, 0.262], 3.45, 3.27, 26, 7.4]),
  model("armory", "potion-of-healing", [5, 8.9, 7.8, 5.43], [[0, -0.153, 0.18], 4.34, 4.41, 12, 13.2]),
  model("armory", "lantern-hooded", [17, 8.2, 7.84, 5.82], [[0, -0.23, 0.176], 4.35, 4.43, 11, 5.4]),
];
export const findModel = (chapter: CodexChapter, id: string) => models.find((m) => m.chapter === chapter && m.id === id);

export function selectedModel(brew: { chapter: CodexChapter; art: string; model: string }) {
  return brew.model === "auto" ? findModel(brew.chapter, brew.art) : models.find((m) => m.id === brew.model);
}
