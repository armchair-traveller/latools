# Global scenario dialogue

The English archive at `/scenario-script` is built with the [scenario guide](scenario-maintenance.md). Run `npm run sync:data` once to refresh both. The older `sync:scenario-script` and `build:scenario-script` command names invoke this same import. The two scenario checks validate both readers together and work without the client.

## Dialogue order

Each step starts at the nonzero `QUEST_INFO_1._Npc_Talk1` through `_Npc_Talk6` fields in slot order. In `NPCTALK`, use `_NpcName` and `_Message` verbatim. Follow `_EventTypeID1` for regular lines. For type 2 prompts, take each populated destination and its corresponding `_Question` text in slot order. Each scene has a separate visited set. Preserve the destination when a choice loops back or rejoins an expanded branch.

The December 24, 2026 Global client has 143 stories, 863 steps, 1,453 scenes, 50,633 dialogue lines and 172 choices. Four scenes skip 18 rows that the Korean archive includes. The first jump in scene 192000301 goes directly to 192000304. Keep the client links even where the row numbers are consecutive. The two languages have separate line counts.

The Global client retains Korean speaker labels in rows 222010403 and 232000807 and Korean text in the fourth choice of 244010508. The reader handles the single truncated player token in row 221010517 at display time. Keep literal line breaks, escape sequences, redactions and name tokens in the snapshot. Display the strings as plain text.

The importer uses the cut-in image for each NPC line when available. It stores the most frequent portrait per named speaker in the index and keeps scene-specific overrides on individual lines. Existing `static/npc/{id}.png` files are shared with the Korean reader. Anonymous labels and missing portraits can fall back to initials.

## Korean archive and verification

The Korean text remains under `static/data/scenario-script/ko`. To review a new [RamuWiki snapshot](https://latale.wiki/scenario-script), run `node scripts/sync-scenario-scripts.mjs --output .cache/scenario-script-review`. Review story and step IDs, chapter order, speaker keys and image availability before replacing the paired Korean directory and rebuilding English.

Run `npm run check:scenario-script` and `node --test tests/scenario*.test.mjs`. Check a character name, dialogue choices in step 901000002, nested choices in step 219009004, and the link back to the same guide step in both languages. The site-wide search indexes are emitted by `npm run build`.
