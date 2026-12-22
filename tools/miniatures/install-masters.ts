// Vite builds the two targets independently. GLBs are fetched on demand and are not precached.
import assert from "node:assert/strict";
import { copyFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { models } from "../../packages/codex/src/models";

const app = resolve("apps/codex");
const copies = models.filter(m => m.chapter === "bestiary").map(({ assetId }) => {
  const file = assetId + ".glb";
  const src = resolve(app, "full-models", file);
  const dest = resolve(app, "dist-home/models", file);
  const master = readFileSync(src);
  const web = readFileSync(dest);
  assert(master.toString("ascii", 0, 4) === "glTF" && master.readUInt32LE(8) === master.length, `Invalid master for ${assetId}`);
  assert(master.length > web.length, `Expected a full-quality master for ${assetId}`);
  return { src, dest };
});
for (const { src, dest } of copies) copyFileSync(src, dest);
console.log(`Installed ${copies.length} full-quality creatures in dist-home.`);
