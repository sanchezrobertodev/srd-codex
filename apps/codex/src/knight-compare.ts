import "@fontsource-variable/cinzel";
import "@fontsource-variable/crimson-pro";
import { createMiniature } from "../../../packages/codex/src/miniature";
import { findModel } from "../../../packages/codex/src/models";
import knightArt from "../../../packages/assets/files/art/monster/knight/page.webp";
import dragonArt from "../../../packages/assets/files/art/monster/ancient-red-dragon/page.webp";
import wolfArt from "../../../packages/assets/files/art/monster/wolf/page.webp";
import mimicArt from "../../../packages/assets/files/art/monster/mimic/page.webp";

const comparisons = [
  { id: "knight", art: knightArt },
  { id: "ancient-red-dragon", art: dragonArt },
  { id: "wolf", art: wolfArt },
  { id: "mimic", art: mimicArt },
];
const requested = new URLSearchParams(location.search).get("model");
const { id, art } = comparisons.find(item => item.id === requested) ?? comparisons[0]!;
const model = findModel("bestiary", id)!;
const knight = id === "knight";
const original = structuredClone(model);
original.facing = 0;
if (id === "wolf") original.detail[0] = [0.825, 0.36, 0.087];
const versions = [knight ? "Original · Blender" : "Previous · H3.1", "Current · H3.5"];

document.title = `${model.name} comparison · SRD Codex`;
document.querySelector("h1")!.textContent = model.name;
document.querySelector<HTMLAnchorElement>("#gallery")!.href = `./?model=${id}`;
const reference = document.querySelector<HTMLImageElement>("#art")!;
reference.src = art;
reference.alt = `${model.name} illustration from the Bestiary`;
reference.classList.toggle("knight", knight);
const navigation = document.querySelector("#creatures")!;
for (const item of comparisons) {
  const link = document.createElement("a");
  link.href = `?model=${item.id}`;
  link.textContent = findModel("bestiary", item.id)!.name;
  if (item.id === id) link.setAttribute("aria-current", "page");
  navigation.append(link);
}
const buttons = document.querySelectorAll<HTMLButtonElement>("button[data-action]");
const panels = Array.from(document.querySelectorAll<HTMLElement>(".view"));
const views: ReturnType<typeof createMiniature>[] = [];
let ready = 0;
const actions = {
  full: () => views[0]!.reset(),
  portrait: () => views[0]!.portrait(),
  back: () => { views[0]!.reset(); views[0]!.turn(Math.PI); },
  in: () => views[0]!.turn(0, 0, .83),
  out: () => views[0]!.turn(0, 0, 1.2),
};
const keys: Record<string, () => void> = {
  ArrowLeft: () => views[0]!.turn(-.18), ArrowRight: () => views[0]!.turn(.18),
  ArrowUp: () => views[0]!.turn(0, -.12), ArrowDown: () => views[0]!.turn(0, .12),
  Home: actions.full, "+": actions.in, "=": actions.in, "-": actions.out,
};
buttons.forEach(button => {
  const action = button.dataset.action as keyof typeof actions;
  button.addEventListener("click", actions[action]);
});
panels.forEach((host, index) => {
  host.previousElementSibling!.textContent = versions[index]!;
  host.setAttribute("aria-label", `${model.name}, ${versions[index]}. Use arrows to rotate both models, plus and minus to zoom.`);
  const status = host.querySelector(".status")!;
  const other = 1 - index;
  views.push(createMiniature(host, index === 0 ? original : model, message => {
    status.textContent = message;
    if (!message && ++ready === 2) buttons.forEach(button => { button.disabled = false; });
  }, {
    ...(index === 0 ? { url: `./original-${id}.glb` } : {}),
    onMove: view => views[other]?.follow(view),
  }));
  host.addEventListener("keydown", event => {
    if (ready !== 2 || !Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    keys[event.key]!();
  });
});
if (import.meta.hot) import.meta.hot.dispose(() => views.forEach(view => view.dispose()));
