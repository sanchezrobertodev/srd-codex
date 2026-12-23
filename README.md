# SRD Codex

**A free, offline-capable rulebook for the 5th edition System Reference Document (SRD 5.1):** every creature, spell, item, class and race in the SRD, with stat blocks laid out like a printed rulebook, one search box, filters you can share as links, and a hand-reviewed ink-and-watercolour illustration for every entry.

**Open it:** https://sanchezrobertodev.github.io/srd-codex/

## What's in it

| Chapter | Entries | Highlights |
|---|---|---|
| Bestiary | 334 creatures | full stat blocks, reactions and legendary actions, filters by CR, type, size, habitat, alignment |
| Spellbook | 319 spells | school, level, class lists, ritual/concentration filters, damage types |
| Armory | 438 items | weapons, armour, gear and 239 magic items, with rarity and attunement |
| Classes | 12 | class tables by level, features, spell slots, starting equipment |
| Races | 9 | traits, ability increases and the SRD subrace |

- **Search everything** with `/` or `Ctrl+K`. Rule terms (conditions, damage types, weapon properties) show a preview on hover or focus.
- **Links are shareable**: `#bestiary.goblin`, or a filtered list such as `#bestiary~cr-1~type-undead`.
- **Light and dark themes**, phone layouts, full keyboard navigation and screen-reader labels (checked against WCAG 2.1 AA with axe).
- **Works offline**: it's a PWA. Open it once and install it; lists and thumbnails are cached up front, full pictures as you view them.

## Homebrew

1. Open **Homebrew** and choose an entry type. **Use example** fills in an editable starting point for that chapter.
2. Give your entry a name. Choose an illustration or upload a PNG, JPEG or WebP up to 290 KB. You can also choose a 3D model independently.
3. Check the live preview (on a phone, tap **Preview**). Select **Save entry** to open your new page. Find it again through search or under **Homebrew** in its chapter.
4. Use **Homebrew → My entries** to edit, duplicate or export your work. To delete an entry, open it for editing and choose **Delete**.

Entries are saved in the current browser on this site. Opening the same URL on another device requires importing your collection there first. Export a JSON backup before clearing site data or changing sites. **Import JSON** adds new IDs and skips existing ones. The collection holds up to 500 entries, subject to browser storage space.

## 3D gallery

Open **3D** in the toolbar or **View in 3D** on a supported page. Drag to orbit, scroll or pinch to zoom, or choose **Spin**. Choose **Portrait** for a creature or **Detail** for an item to see a close-up. **Reset** restores the starting view. With the model focused, use the arrow keys, +, − and Home. Press Escape to return to the book.

The site loads 69 miniatures on demand. Sixty-five creature models cover 72 Bestiary entries. Alternate forms such as the vampire bat and wereboar share models with the corresponding animals and keep their own stat blocks. The Potion of Healing has moving liquid, reflections and bubbles. Drag to rock the surface. The potion stays still when your device requests reduced motion. The viewer requires WebGL 2. The service worker caches models as you view them. The standalone file omits the viewer. For direct links, use `?model=ancient-red-dragon` or `?homebrew=bestiary`.

### Compare sizes

Open any Bestiary entry or one of the four modeled items. Choose **Compare size**. The gallery opens the same tool in 3D. Choose a reference character, then switch between the illustration and the rotating model where available. Drag the model or use the left and right arrow keys. Home resets the angle. Your browser remembers the character selection.

The reference is a standing illustration in both views. Humans start at 1.8 m. The other eight display heights are representative values informed by the [SRD race descriptions](https://media.wizards.com/2016/downloads/DND/SRD-OGL_V5.1.pdf). The [combat rules](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat) define occupied space separately from physical dimensions. The comparison uses editable estimates for each pose, from the bottom to the highest visible point including gear. Change the height in metres to try a different scale. **Reset** restores the estimate. Your edits last until you close the comparison.

The estimates live in `packages/codex/src/scale.ts`. The illustration view measures the nontransparent bounds of each drawing. The 3D view uses a level orthographic camera and fits the model's full turning radius so rotation preserves its height.

### Add miniatures

To add a miniature, register its chapter, ID and camera views in `packages/codex/src/models.ts`. Put each creature master under `apps/codex/full-models/<entry-id>.glb` and add a profile in `tools/miniatures/prepare-pages.mjs`. Keep the masters backed up separately. Git tracks only the optimized copies and the four item GLBs in `apps/codex/public/models/`.

- The 65 creature models use Tripo Studio H3.5 GLBs with 2K textures generated from their Bestiary illustrations. The Giant Spider has a local repair that adds its missing pair of walking legs. The Chuul has a local adjustment to attach a loose tentacle to its body. The viewer renders the Ghast’s separate vapor plume as translucent mist. It decodes the compressed meshes and uses the facing angles and camera positions in `models.ts`. Earlier Blender studies remain in `tools/miniatures`.
- The four items use Blender 5.2 scripts in `tools/miniatures`. Keep `finish.py` alongside the scripts. Run `blender -b --factory-startup --python-exit-code 1 -P tools/miniatures/treasures.py -- longsword shield potion-of-healing lantern-hooded`. Copy the resulting GLBs from beside the script after review. The glass and elixir material names, bottle dimensions and scale in `treasures.py` are paired with `packages/codex/src/potion.ts`.
- To reproduce the older Tripo v3.1 comparison models, run `node tools/miniatures/prepare-tripo.mjs input.glb output.glb 142000` from the workspace root. This local step reduces the mesh while keeping the original texture maps. Use a triangle budget of 142000 for the Wolf, 167000 for the Mimic, or 212000 with the additional `--smoke` flag for the dragon’s separate plume.

For optional local comparisons, place an earlier GLB at `apps/codex/original-<entry-id>.glb` and open `/knight-compare.html?model=<entry-id>` on the development server. Use the Blender study for the Knight and the v3.1 versions for the other creatures. Both views share the camera controls. The original GLBs stay on the developer’s machine. The comparison page and those files are excluded from the site build.

### Compare full and optimized models locally

1. Use Node and FFmpeg with libwebp to generate the public copies from the local masters. Run `node tools/miniatures/prepare-pages.mjs goblin` to update one creature or omit the ID to refresh all of them. This overwrites the selected optimized files.
2. Run `pnpm dev` and open [the comparison viewer](http://localhost:5175/model-compare.html?model=warhorse-skeleton). Select a creature from any batch in the menu. The development gallery uses full-quality files when available and falls back to the public copies.
3. Choose **Portrait** and rotate either view to inspect the face. Switch between **Full** and **Pages** at the same angle to check small details.

The optimizer reduces a single static Studio mesh with meshoptimizer and preserves UV seams. It encodes colour as WebP and stores normal and material maps as JPEG with full chroma sampling. The 2 MB target applies to each file. The viewer reports file bytes and triangle counts. The comparison tool and local masters stay outside the Pages build.

## Run it locally

Needs Node 22+ and pnpm 9 (`corepack enable`).

```bash
pnpm install
pnpm dev          # http://localhost:5175
pnpm test         # unit tests
pnpm typecheck
```

### Builds

- `pnpm build` creates `apps/codex/dist/` for GitHub Pages with optimized creatures.
- `pnpm build:home` creates `apps/codex/dist-home/` for the home server with full-quality creatures. It requires all local masters. Both builds use the same URLs and item models.
- `pnpm build:single` → `apps/codex/dist-single/index.html`: one self-contained file (about 4 MB, no pictures; entries show silhouettes). Open it from disk or keep it on a USB stick.

Set `DND_RELEASE=1` on a build to refuse it while any picture is a placeholder or unreviewed (the Pages deploy does this).

### Deploying

Pushing to `main` runs `.github/workflows/pages.yml`: typecheck, tests, a release build, then GitHub Pages. In the repository's **Settings → Pages**, the source must be **GitHub Actions**.

## Layout

```
apps/codex        the site: Vite + React + Tailwind, PWA
packages/codex    the Codex component (chapters, search, filters, pages) — see its README
packages/data     SRD 5.1 data as typed JSON, and the importer that builds it from 5e-database
packages/shared   the data types
packages/assets   illustrations, icons, the art manifest and the licence log
```

The game data was normalised from [5e-bits/5e-database](https://github.com/5e-bits/5e-database). To re-import, copy that repo's `src/2014/5e-SRD-*.json` files into `packages/data/raw/` without the `5e-SRD-` prefix (`Classes.json`, `Monsters.json`, …) and run `pnpm import-srd`.

## Origin

The Codex began as the in-game rulebook of a private D&D-style game by the same author and was copied out on 2026-10-17 to stand on its own. The `@dnd/*` package names and the story ids in comments (`DAG-…`) come from there.

## Licences

- **Code:** MIT, see [LICENSE](LICENSE).
- **Illustrations:** CC BY 4.0, AI-generated and reviewed by hand, see [LICENSE-ART.md](LICENSE-ART.md).
- **SRD 5.1 text and data:** © Wizards of the Coast LLC, CC BY 4.0.
- **Icons:** game-icons.net, CC BY 3.0.

Full details and attributions: [NOTICE.md](NOTICE.md).

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, licensed under the Creative Commons Attribution 4.0 International License. SRD Codex is unofficial and is not affiliated with or endorsed by Wizards of the Coast.
