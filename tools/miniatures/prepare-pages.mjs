// Create the public GLBs from local masters. No uploads, API calls or deployments.
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const profiles = {
  // Triangle target, colour map edge and normal map edge in pixels.
  "warhorse-skeleton": [98000, 2048, 1536],
  "ogre-zombie": [98000, 2048, 1536],
  "minotaur-skeleton": [98000, 2048, 1536],
  zombie: [98000, 2048, 1536],
  ghoul: [98000, 2048, 1536],
  ghast: [98000, 2048, 1536],
  wight: [98000, 2048, 1536],
  mummy: [92000, 2048, 1280],
  "mummy-lord": [98000, 2048, 1536],
  lich: [98000, 2048, 1536],
  "vampire-vampire": [98000, 2048, 1536],
  "vampire-spawn": [98000, 2048, 1536],
  merfolk: [98000, 2048, 1536],
  sahuagin: [98000, 2048, 1536],
  merrow: [98000, 2048, 1536],
  "sea-hag": [98000, 2048, 1536],
  chuul: [98000, 2048, 1536],
  aboleth: [98000, 2048, 1536],
  assassin: [98000, 2048, 1536],
  gladiator: [98000, 2048, 1536],
  grimlock: [98000, 2048, 1536],
  duergar: [98000, 2048, 1536],
  drow: [98000, 2048, 1536],
  "deep-gnome-svirfneblin": [98000, 2048, 1536],
  "half-red-dragon-veteran": [98000, 2048, 1536],
  lizardfolk: [98000, 2048, 1536],
  commoner: [98000, 2048, 1536],
  noble: [98000, 2048, 1536],
  scout: [98000, 2048, 1536],
  spy: [98000, 2048, 1536],
  thug: [98000, 2048, 1536],
  veteran: [98000, 2048, 1536],
  "tribal-warrior": [98000, 2048, 1536],
  berserker: [98000, 2048, 1536],
  acolyte: [98000, 2048, 1536],
  cultist: [98000, 2048, 1536],
  "cult-fanatic": [98000, 2048, 1536],
  priest: [98000, 2048, 1536],
  mage: [98000, 2048, 1536],
  archmage: [98000, 2048, 1536],
  druid: [98000, 2048, 1536],
  kobold: [98000, 2048, 1536],
  orc: [98000, 2048, 1536],
  hobgoblin: [98000, 2048, 1536],
  bugbear: [98000, 2048, 1536],
  gnoll: [98000, 2048, 1536],
  bandit: [98000, 2048, 1536],
  "bandit-captain": [98000, 2048, 1536],
  guard: [98000, 2048, 1536],
  bat: [98000, 2048, 1536],
  boar: [94000, 2048, 1280],
  tiger: [94000, 2048, 1280],
  "dire-wolf": [94000, 2048, 1280],
  panther: [98000, 2048, 1536],
  "black-bear": [100000, 2048, 1536],
  goblin: [98000, 2048, 1536],
  skeleton: [98000, 2048, 1536],
  "giant-rat": [94000, 2048, 1280],
  "brown-bear": [91000, 2048, 1280],
  "giant-spider": [85000, 2048, 1280],
  owlbear: [98000, 2048, 1536],
  knight: [98000, 2048, 1536],
  "ancient-red-dragon": [98000, 2048, 1536],
  wolf: [88000, 1792, 1280],
  mimic: [98000, 2048, 1536],
};
const path = relative => fileURLToPath(new URL(relative, import.meta.url));
const codex = "../../apps/codex/";
const target = codex + "public/models/";
const selected = process.argv.slice(2);
const ids = selected.length ? selected : Object.keys(profiles);
for (const id of ids) if (!Object.hasOwn(profiles, id)) throw Error("No preview profile for " + id);

mkdirSync(path(target), { recursive: true });
let total = 0, compact = 0;
const results = ids.map(id => {
  const input = path(codex + "full-models/" + id + ".glb");
  const output = path(target + id + ".glb");
  const args = [path("optimize-studio.mjs"), input, output, ...profiles[id].map(String)];
  const info = JSON.parse(execFileSync(process.execPath, args, { encoding: "utf8" }));
  total += info.full;
  compact += info.web;
  if (statSync(output).size > 2000000) console.warn(id + " is above the 2 MB target");
  return { id, full: info.full, web: info.web, triangles: info.triangles, saved: (100-100*info.web/info.full).toFixed(1)+"%" };
});
console.table(results);
console.log(`${total} bytes → ${compact} bytes. Compare at /model-compare.html?model=${ids[0]}`);
