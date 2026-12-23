import "@fontsource-variable/cinzel";
import "@fontsource-variable/crimson-pro";
import { createMiniature } from "../../../packages/codex/src/miniature";
import { findModel, models } from "../../../packages/codex/src/models";
import { artFor } from "@dnd/assets";

const batches = [
  { title: "Undead mounts and brutes", ids: ["warhorse-skeleton", "ogre-zombie", "minotaur-skeleton"] },
  { title: "Walking dead", ids: ["zombie", "ghoul", "ghast", "wight", "mummy", "mummy-lord", "lich", "vampire-vampire", "vampire-spawn"] },
  { title: "Coast and marsh", ids: ["merfolk", "sahuagin", "merrow", "sea-hag", "chuul", "aboleth"] },
  { title: "Underground fighters", ids: ["assassin", "gladiator", "grimlock", "duergar", "drow", "deep-gnome-svirfneblin", "half-red-dragon-veteran", "lizardfolk"] },
  { title: "Town and wilderness", ids: ["commoner", "noble", "scout", "spy", "thug", "veteran", "tribal-warrior", "berserker"] },
  { title: "Tower and temple", ids: ["acolyte", "cultist", "cult-fanatic", "priest", "mage", "archmage", "druid"] },
  { title: "Raiding party", ids: ["kobold", "orc", "hobgoblin", "bugbear", "gnoll", "bandit", "bandit-captain", "guard"] },
  { title: "Shared beast forms", ids: ["bat", "boar", "tiger", "dire-wolf", "panther", "black-bear"] },
  { title: "First encounters", ids: ["goblin", "skeleton", "giant-rat", "brown-bear", "giant-spider", "owlbear"] },
];
const previous = models.filter(m => m.chapter === "bestiary" && !batches.some(group => group.ids.includes(m.id)));
batches.push({ title: "Earlier models", ids: previous.map(m => m.id) });
const requested = new URLSearchParams(location.search).get("model") ?? "";
const model = findModel("bestiary", requested) ?? findModel("bestiary", "warhorse-skeleton")!;
const { assetId: id, name } = model;
document.title = `${name} · Full quality and Pages preview`;
document.querySelector("h1")!.textContent = name;
document.querySelector<HTMLAnchorElement>("#gallery")!.href = `./?model=${model.id}`;
const img = document.querySelector<HTMLImageElement>("#art")!;
const art = artFor("monster", id, "page");
if (art && "src" in art) img.src = art.src;
img.alt = `${name} Bestiary illustration`;
img.classList.toggle("tall", id === "knight" || id === "skeleton");

const select = document.querySelector<HTMLSelectElement>("#choose")!;
const nav = document.querySelector("nav")!;
for (const { title, ids } of batches) {
  const group = document.createElement("optgroup");
  group.label = title;
  const active = ids.includes(id);
  if (active) nav.setAttribute("aria-label", title);
  for (const key of ids) {
    const item = findModel("bestiary", key)!;
    group.append(new Option(item.name, key, key === id, key === id));
    if (!active) continue;
    const link = document.createElement("a");
    link.href = `?model=${key}`;
    link.textContent = item.name;
    if (key === id) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  select.append(group);
}
select.addEventListener("change", () => { location.search = "?model=" + select.value; });

const main = document.querySelector("main")!;
const modes = document.querySelectorAll<HTMLButtonElement>("button[data-mode]");
modes.forEach(button => button.addEventListener("click", () => {
  main.dataset.mode = button.dataset.mode!;
  modes.forEach(other => other.setAttribute("aria-pressed",String(button === other)));
}));
const bytes: number[] = [];
const versions = ["Full quality", "Pages preview"];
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
  host.setAttribute("aria-label", `${model.name}, ${versions[index]}. Use arrows to rotate both models, plus and minus to zoom.`);
  const status = host.querySelector(".status")!;
  const other = 1 - index;
  views.push(createMiniature(host, model, message => {
    status.textContent = message.startsWith("The model could not load")
      ? (index === 0 ? "Full-quality file unavailable on this device." : "Optimized file unavailable.")
      : message;
    if (!message && ++ready === 2) buttons.forEach(button => { button.disabled = false; });
  }, {
    url: index === 1 ? `./models/${id}.glb?pages` : `./full-models/${id}.glb`,
    onSize: (size, triangles) => {
      bytes[index] = size;
      host.previousElementSibling!.textContent = `${(size / 1e6).toFixed(2)} MB · ${triangles.toLocaleString("en-US")} triangles`;
      if (bytes[0] && bytes[1]) {
        document.querySelector("#saving")!.textContent = `Optimized file saves ${(100 - 100 * bytes[1] / bytes[0]).toFixed(1)}%.`;
      }
    },
    onMove: view => views[other]?.follow(view),
  }));
  host.addEventListener("keydown", event => {
    if (ready !== 2 || !Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    keys[event.key]!();
  });
});
if (import.meta.hot) import.meta.hot.dispose(() => views.forEach(view => view.dispose()));
