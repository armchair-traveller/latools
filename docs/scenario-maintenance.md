# Global scenario walkthrough

The English guide at `/scenario` and [script reader](scenario-script-maintenance.md) share story and quest records from LaTale Global. The current snapshot uses build `2026-12-24_751619c7a829_3`. The Korean view and side-by-side reading use the preserved [RamuWiki walkthrough](https://latale.wiki/progression/scenario).

## Refresh

Only a refresh requires Python 3, the installed Global client, and the active blueprint index. Normal development, checks and deployment use the committed JSON. From the latools root, stage and check the new English data first.

```sh
npm run sync:data -- --output .cache/global-review
npm run check:scenario -- --output .cache/global-review
```

The importer uses the row API behind `../protorig/blueprints/index/query.py --ldt-rows`. It resolves the client directory from the active manifest, honors archive priority, and checks the live table hashes against `ldt-schemas.json`. Pass `--blueprints PATH` or `--spf-dir PATH` after the npm separator to override either location. If the live files differ from the active build, refresh the blueprint index before importing. To inspect a single objective, run the following command.

```sh
python3 ../protorig/blueprints/index/query.py --ldt-rows QUEST_INFO_1 --key 901000001
```

Review the build ID, table hashes, totals and changed records. Run `npm run sync:data` to publish both English snapshots. The importer stages `scenario/en.json`, `scenario-script/index.json`, and `scenario-script/stories/` under `static/data` and rolls back failed replacements. It leaves the Korean snapshots and shared portraits in place.

## Data sources

- `STORY_QUEST` contains chapter headings, scenario titles, main/side type, section and chapter numbers, levels and prerequisite messages. Follow `_Quest_Link` to the ordered `_QuestID1` through `_QuestID30` in `STORY_QUESTLIST`. The two unlinked temporary lists are excluded. Ascension II starts at a stored ultra level of 10000, with 100 units per level.
- `QUEST_1` and `QUEST_INFO_1` provide step titles, objectives, mission notes, NPCs and locations. Start fields use the second info slot. Turn-ins use the completion NPC record from `NPC` and the first info slot.
- Kill and collection missions, consumption fields and `QUEST_REWARD_1` supply targets and quantities. Resolve names and descriptions by ID in `GLOBAL_MOB`, `ITEM_1` through `ITEM_3` and `INDUN`. Distinct item IDs can share a name. Keep zero counts for references without a required quantity. Exclude wiki mentions without an item ID from English item lists.
- The walkthrough also supplies route sequences, item acquisition hints, dialogue grants and five supplemental notes. `scripts/scenario-guide-extras.json` maps these to portal and monster IDs and supplies text for directions without a client equivalent. An acquisition's `questId` identifies the granting step. The client field `missionNote` is separate from these supplemental notes.

To review a newer Korean walkthrough independently, run `node scripts/sync-scenarios.mjs --output .cache/scenario-review`. Compare its IDs, order, supplemental strings and checksum against `static/data/scenario/index.json`. A changed snapshot needs review before replacing that file and regenerating English. If a new step lacks annotations or the paired item lists no longer align, reconcile the walkthrough before publication. Avoid editing generated English records.

Run `npm run check:scenario`, `npm test`, `npm run check` and `npm run build`. In the browser, verify a step link, a bilingual item description, the localized quest search, and an Ascension II scenario.
