# LaTale Tools

A growing collection of English-language LaTale fan utilities, including a scenario walkthrough and static value rankings for current events and flash sales.

## Features

- Tool Library at `/` with categories, reorderable favorites, recent work, and dark and light themes
- Search with Ctrl+K or Cmd+K for tools, saved builds, dungeon profiles, enhancement presets, quests, and dialogue. Use the arrow keys and Enter to open a result. Ctrl+B or Cmd+B toggles navigation.
- [Interface, local data and artwork](docs/starfall.md)
- Specification Analyzer at `/spec-analyzer`: character stats, current-model damage ranges, saved-build, upgrade and HP comparisons, stat distribution, a searchable skill catalog, and locally saved builds with JSON import/export
- Equipment score at `/equipment-score`: compare weighted options across 16 equipment types using [RamuWiki's equipment score model](https://latale.wiki/tools/equipment-score)
- Enhancement calculator at `/enhancement-calculator`: plan equipment enhancement materials, expected dungeon runs, completion time, and Ely costs using [RamuWiki's enhancement calculator](https://latale.wiki/tools/enhancement-calculator)
- Runestone at `/runestone`: arrange eight of 30 runes in game order, read an assigned build from screen sharing or a screenshot, compare tier scores, and auto-select the highest-scoring setup using [RamuWiki's runeword calculator](https://latale.wiki/runewords) with English rune and effect terminology from `lt-runestone-calculator`
- Inventory expansion checklist at `/inventory-expansion`: 137 translated reward sources, English/Korean search, slot totals, and progress saved in the browser
- Scenario walkthrough at `/scenario`
- Separate dialogue reader at `/scenario-script`, with Global client dialogue, the Korean original, character portraits, dialogue choices, and a customizable character name
- Current event exchange guide at `/event-exchange`, ranked by maintainer-confirmed Ely value per point
- Current flash sale guide at `/flash-sale`, ranked per cycle by maintainer-confirmed Ely value per LTC
- All 143 main and side scenarios, with 863 ordered quest steps across four chapters
- Global quest names, objectives, NPCs, mission notes, and item details alongside the Korean walkthrough
- Main/side and chapter filters; search quests, locations, NPCs, dungeons, monsters, and items in English or Korean
- Shareable scenario and individual-step URLs, including restoration on reload
- Required, granted, consumed, and reward items with descriptions and acquisition details
- Responsive desktop and mobile layouts
- shadcn-svelte component system with a shared app sidebar and semantic theme tokens

## Development

```sh
npm install
npm run dev
```

Useful checks:

```sh
npm run check
npm run check:event-exchange
npm run check:flash-sale
npm run check:scenario
npm run check:scenario-script
npm run check:dungeon-earnings:release
npm test
npm run build
```

The app uses the current SvelteKit CLI defaults with TypeScript, Tailwind CSS, `@sveltejs/adapter-vercel`, and shadcn-svelte.

See [`docs/event-exchange-maintenance.md`](docs/event-exchange-maintenance.md) and [`docs/flash-sale-maintenance.md`](docs/flash-sale-maintenance.md) for the Codex-assisted update workflows. Raw screenshots, drafts, and generated review sheets stay under the ignored `.cache/` directory.

The equipment calculator's source snapshot, preserved formula details, and verification steps are documented in [`docs/equipment-score-reference.md`](docs/equipment-score-reference.md).

The enhancement planner's source data, dungeon-yield rules, and wiki parity checks are documented in [`docs/enhancement-calculator-reference.md`](docs/enhancement-calculator-reference.md).

The Runestone snapshot in `src/lib/data/runestone.json` records the wiki source URLs and checksums alongside the English terminology source. Its scoring sums the selected runes, adds the eighth rune's score again only when all eight slots are filled, rounds to one decimal place, and caps the result at 500. Tier thresholds remain 200 / 270 / 330 / 400 / 500, and Insight retains the wiki's 75-point score under review. Run `node --test tests/runestone*.test.mjs` to check the catalog and calculation parity.

Runestone screen reading is a browser-local input for that same calculator. Share the game window with the complete rune ring visible, or upload, drop, or paste a screenshot. The reader locates the ring as the panel moves and places the center rune in slot eight. When rolling shows adjacent New and Current Runestone Effects panels, it reads the new roll on the left. Only complete, confident readings update the selection; live capture requires matching consecutive readings. Unreadable frames preserve the last selection, and manual edits stop sharing. Screen sharing requires a supported desktop browser and HTTPS (or localhost). Screenshots and video frames are processed locally and are not uploaded. The recognition code is independently implemented; only the game rune image assets come from the reference project.

For detector regression checks, serve the repository with `python3 -m http.server 8000`, open `/tests/runestone-detection.browser.html`, and run `await runRunestoneDetectionChecks()` in the browser console. This checks every glyph, comparison-panel selection, and rejection of incomplete or invalid rings using the bundled rune artwork. Optional `screenUrl`, `flameUrl`, and `dualScreenUrl` arguments can point to screenshots in ignored `.cache/` for movement, scaling, noise, flame, and side-by-side checks without committing private images.

## Project-scoped agent skills

The shadcn-svelte and official Svelte AI skills are installed locally in `.agents/skills` and recorded in `skills-lock.json`. The repository also includes a project-specific flash-sale maintainer skill for repeatable sale analysis. No global skill install is required.

## Refreshing the scenario guide and scripts

The English [guide](docs/scenario-maintenance.md) and [dialogue reader](docs/scenario-script-maintenance.md) use the installed LaTale Global client. The December 24, 2026 build includes 143 scenarios, 863 steps, 50,633 linked dialogue lines and 172 choices. Both readers support Korean and shareable step links. The script reader loads one story at a time.

The site builds and runs from checked-in snapshots. To refresh both English readers together, use Python 3 and the matching active index in `../protorig/blueprints`.

```sh
npm run sync:data -- --output .cache/global-review
npm run check:scenario -- --output .cache/global-review
npm run sync:data
```

## Attribution

This is an unofficial fan project and is not affiliated with Actoz Soft or the official LaTale service. English scenario text comes from LaTale Global. RamuWiki provides the [Korean walkthrough and supplemental directions](https://latale.wiki/progression/scenario) and the [Korean dialogue archive and portrait references](https://latale.wiki/scenario-script). LaTale's name, images, game data, and story text belong to Actoz Soft and their respective rights holders.

## Specification Analyzer

The analyzer uses the current [community wiki](https://latale.wiki/tools/spec-analyzer) damage model, including float32 rounding, level-scaled defense, guard, and critical resistance. The English and Korean v3.4.1 workbooks linked on the page provide input guidance and terminology. Inputs come from the buffed detailed Status Window; additional summon bonuses should only be selected when they are absent from those inputs.

The analyzer uses `src/lib/spec-engine/engine.js` and `data.js`. Its existing persistence layer in `src/lib/spec-engine/persistence.ts` validates saves, drafts and imports. Build comparison uses the same dungeon and damage settings for both builds. It keeps each build’s stats and skills separate. Placed-skill reflection values remain community estimates.

Run `node --test tests/spec-*.test.mjs` to verify the reference damage fixtures, calculation invariants, comparisons and saved builds. Update the fixtures only alongside a reviewed model change.
