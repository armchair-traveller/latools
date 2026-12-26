# Starfall over Elias

The Tool Library lists the ten implemented tools. Add a route to `src/lib/tool-navigation.ts` to include it in search, its category and the library. Category counts use the same registry. The first visit goes straight to the tool list. Subsequent visits show cards for recently opened tools. Players can star tools in the library or from a tool and reorder them under Favorites.

## Local data

The library keeps theme, grid preference, favorites and optional activity summaries in `latale-library-v1` in local storage. Clearing recent activity leaves tool settings and saves intact. The sidebar uses the existing sidebar cookie. No account is required.

- The inventory checklist, Dungeon Earnings, and Spec Analyzer retain their existing save formats and keys. A Spec Analyzer result opened from search uses a local save ID to preview the build. To move builds between devices, use the JSON export and import.
- Equipment Score stores option strings, equipment, grade and profile under `latools:equipment-score:v1`. Runestone stores only the ordered rune IDs under `latools:runestone:v1`. Screenshot and video processing stays in the browser.
- Enhancement keeps a separate draft for the main plan and each preset in session storage under `latale-enhancement-v1:`. The URL selects the preset. Edits belong to the tab.
- Flash Sale personal estimates stay in memory. Activity records the public cycle title and link. Opening another page discards the estimates.

The search endpoint emits three static files from the project catalogs during the production build. The browser loads the catalog and the relevant English or Korean dialogue index on demand. Matching and saved-build lookup happen in the browser. No query is sent to a search service. Selecting a result opens its regular route, including any language, preset or step parameters.

## Artwork

The library banner and nine illustrated tool icons were created with ImageGen for this project. LaTale belongs to Actoz Soft and its respective rights holders. The following assets are bundled under `static/art` so that loading a page requires no third-party image requests.

- [Global LaTale](https://latale.papayaplay.com/latale.do) supplied the [Elias scenery](https://static.papayaplay.com/static/assets/images/latale/renewal/home-page/footer_bg.jpg), [Priring](https://static.papayaplay.com/static/assets/images/latale/renewal/home-page/priring.png), [Priring with coins](https://static.papayaplay.com/static/assets/images/latale/renewal/home-page/priring_03.png) and [site mascot](https://static.papayaplay.com/static/assets/images/latale/renewal/download-page/ch4.png).
- Scene illustrations use [Door of Dreams](https://static.papayaplay.com/static/assets/images/latale/renewal/artwork/minified/Door_of_Dreams.jpg), [wallpaper 17](https://static.papayaplay.com/static/assets/images/latale/renewal/artwork/minified/Wallpaper_20251231_17.jpg) and [wallpaper 18](https://static.papayaplay.com/static/assets/images/latale/renewal/artwork/minified/Wallpaper_20251231_18.jpg).
- [Global Stella](https://latale.papayaplay.com/latale.do?tp=update_stella) supplied Pleroma, Atalante and the purple monster. Scenery is decorative. Game values and progression come from the project data.
- The four Flash Sale previews are compressed copies of the official posters linked by snapshot 6529. If a later sale has no local preview, the source links stay available.
- DM Sans and Crimson Pro are bundled via Fontsource. Interface icons use Lucide. Existing local NPC, buff and item art is reused across the tools.
