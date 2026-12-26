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
- Separate dialogue reader at `/scenario-script`, with fresh English translations, the Korean original, character portraits, dialogue choices, and a customizable character name
- Current event exchange guide at `/event-exchange`, ranked by maintainer-confirmed Ely value per point
- Current flash sale guide at `/flash-sale`, ranked per cycle by maintainer-confirmed Ely value per LTC
- All 143 main and side scenarios, with 863 ordered quest steps across four chapters
- Complete English translation of quest names, objectives, NPCs, travel directions, and item details, with the Korean source available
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

## Refreshing the scenario guide

The checked-in snapshot is ready to use. To fetch the latest original Korean walkthrough:

```sh
npm run sync:data
```

The importer reads the public data embedded in [RamuWiki's scenario guide](https://latale.wiki/progression/scenario), validates its structure, and atomically replaces only `static/data/scenario/index.json`. It preserves the source strings and quest/step order, records the source update date and a content checksum, and makes no translation requests. The complete English translation lives separately in `static/data/scenario/en.json`, keyed by the exact original text. Publishing stops if new source text needs translation.

For a review snapshot before updating the site:

```sh
node scripts/sync-scenarios.mjs --output .cache/scenario-review
```

See [`docs/scenario-maintenance.md`](docs/scenario-maintenance.md) for the data contract and verification steps.

## Scenario scripts

The separate `/scenario-script` reader contains fresh English translations of all 143 stories and 50,651 dialogue lines in [RamuWiki's dialogue archive](https://latale.wiki/scenario-script), including all 172 choices. Source text and translation catalogs are kept separately under `static/data/scenario-script`. English and Korean titles are searchable, and story/step/language selection is stored in shareable URLs. Only the selected story is loaded, and the reader shows one step at a time.

Run `npm run build:scenario-script` to assemble translation catalogs and `npm run check:scenario-script` to verify full English coverage, source consistency, dialogue branches, and player-name tokens. Full translation coverage is required before release. When future source updates are being translated, incomplete stories are explicitly marked in the reader and remain available in Korean.

See [`docs/scenario-script-maintenance.md`](docs/scenario-script-maintenance.md) for source refreshes, translation maintenance, and verification.

## Attribution

This is an unofficial fan project and is not affiliated with Actoz Soft or the official LaTale service. The walkthrough comes from [RamuWiki's scenario guide](https://latale.wiki/progression/scenario), redesigned in its [August 31, 2026 patch notes](https://latale.wiki/patch-notes). LaTale's name, images, game data, and story text belong to Actoz Soft and their respective rights holders.

## Specification Analyzer

The analyzer uses the current [community wiki](https://latale.wiki/tools/spec-analyzer) damage model, including float32 rounding, level-scaled defense, guard, and critical resistance. The English and Korean v3.4.1 workbooks linked on the page provide input guidance and terminology. Inputs come from the buffed detailed Status Window; additional summon bonuses should only be selected when they are absent from those inputs.

The analyzer uses `src/lib/spec-engine/engine.js` and `data.js`. Its existing persistence layer in `src/lib/spec-engine/persistence.ts` validates saves, drafts and imports. Build comparison uses the same dungeon and damage settings for both builds. It keeps each build’s stats and skills separate. Placed-skill reflection values remain community estimates.

Run `node --test tests/spec-*.test.mjs` to verify the reference damage fixtures, calculation invariants, comparisons and saved builds. Update the fixtures only alongside a reviewed model change.
