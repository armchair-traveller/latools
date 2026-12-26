# Dungeon Earnings maintenance

The [estimator](../src/lib/dungeon-earnings.js) compares selling rewards at auction with performing upgrades for customers and selling the remaining tradable rewards. It uses checked-in Global data and local player settings. Ely per hour assumes repeated clears at the entered pace. It does not enforce entry limits or predict demand for services.

## What to update

- [Catalog](../static/data/dungeon-earnings/catalog.json) holds dungeon profiles, default yields, Global item IDs, service recipes, conversion costs and the buff list.
- [Snapshot index](../static/data/dungeon-earnings/index.json) selects a dated file under `static/data/dungeon-earnings/snapshots/`. Each price has its own date and sources.
- [Global recipes](dungeon-earnings-global.md) documents upgrade ingredients, provider fees, output locks, NPC exchanges and the optional local client check.
- [Global loot verification](dungeon-earnings-loot.md) lists chest, monster and item IDs, assumptions and queries for checking a new client build.

Keep raw screenshots and working calculations under the ignored `.cache/dungeon-earnings/<date>/` directory. Save only the reviewed data and local assets in the published catalog.

## Expected rewards

These values are **per material per clear**. Each dungeon has two main materials. Players can override average quantities for each dungeon and difficulty. Selecting a buff changes the cost calculation without recalculating drop rates.

| Dungeon | D4 | D5 | Basis |
| --- | ---: | ---: | --- |
| Pleroma and Emeraldia | 118 | 121 | Observed capped drop model. Midpoint of 110–120 raw plus three dismantled bases at D4 or six at D5. |
| Wings of Icarus and Rikimo Pelke | 118 | 127.5 | Same D4 model. D5 includes 121, one extra dismantled base and half the observed 7–15 material bag's mean. |
| Amaranth Nova | 65 | 78 | Global chest estimate. D5 assumes one roll from each of two ore crystals. Boss drops, salvage, quests and point rewards are excluded. |

The first four profiles use maintainer observations from August 7, 2026. Nova uses the December 24 Global tables. Treat both as estimates. Record the route and included rewards when replacing a default with measured averages. The D5 totals already include the modeled extras. Keep `d5BonusEligible: false` on these rows to avoid applying another multiplier.

Each D5 profile also includes three tradable advanced equipment coupons and 21 ascension stones. Stones can be used for upgrades and contribute no auction proceeds. D4 has neither reward.

## Services

Each profile's `serviceStrategyIds` specifies the order in which recipes consume a shared inventory. For each recipe, the engine divides each available input by its required quantity and takes the smallest result. Fractional service counts represent averages over many clears. The engine deducts only the provider's Ely fee from the customer payment. Customers provide equipment and Seal Locks. The [verified recipe table](dungeon-earnings-global.md#upgrade-services) lists the individual lock counts.

- Pleroma and Emeraldia use 0→6 at D4. D5 allocates 6→7 first, then uses the remaining materials for 0→6. Pleroma now needs 60 of each material and no Ely for 0→6. The standard 6→7 needs 100 of each, 50 stones and 200m Ely. The Annihilation of Praise exception is documented separately.
- Both Pleroma customer quotes are pending. The August quotes predate the Global cost reduction. An unknown payment leaves the service estimate incomplete until the player enters a quote or the snapshot is updated.
- Icarus and Rikimo support 6→7 at D5. Their 20b and 30b payments are provisional. Market revenue in this scenario uses only materials left after the service.
- Nova D5 uses the sealable Kaulini 6→7 recipe once the player enters a customer quote. Break-even payments equal the provider fee plus the net auction value of the consumed materials. For Nova at 10b per coupon this is 2b + 3,400 × 4.9m = 18.66b Ely per upgrade.

## Auction pricing

Store the **gross price of one whole coupon** in `unitEly` and use the same unit for price overrides. An advanced equipment coupon is sold individually and incurs only the 1% auction fee.

Icarus, Rikimo and Nova each allow an [NPC conversion](dungeon-earnings-global.md#material-coupons) of 2,000 units of either single material for 100m Ely. Both inputs share a `marketPriceItemId`, a `marketLotSize` of 2,000 and a `marketConversionCostPerUnitEly` of 50,000. The estimate spreads each coupon's proceeds across its contributing materials. Players must accumulate a full lot of one type to perform the actual exchange.

`Net per material = (gross coupon price × 0.99 − 100,000,000) ÷ 2,000`

| Material coupon | Gross | Net per coupon | Net per material | Quote date |
| --- | ---: | ---: | ---: | --- |
| Wings of Icarus | 5b | 4.85b | 2.425m | 2026-08-07 |
| Rikimo Pelke | 12b | 11.78b | 5.89m | 2026-08-07 |
| Amaranth Nova | 10b | 9.8b | 4.9m | 2026-12-26, provisional |

The December snapshot also uses a provisional **300m gross** per Nova advanced equipment coupon. The resulting Nova proceeds before buffs are 637m per D4 clear (130 materials) and 1.6554b per D5 clear (156 materials plus three advanced coupons). Do not pre-deduct fees or credit a coupon for both sale and redemption.

The August snapshot uses the old per-material price keys. Preserve that file. When migrating old player overrides from `wings-of-icarus-main-material` or `rikimo-pelke-main-material` to the corresponding `-material-coupon` key, multiply by 2,000 once. Keep the stable dungeon ID `likimo-pelke` for Rikimo profiles. Editable Ely values accept whole numbers, grouped digits and case-insensitive `k`, `m` and `b` suffixes. Display rounding has no effect on calculations.

## Buffs and pricing

Five buffs are essential. The engine includes Flasks, Critical Oil, Alvis Support Potion, Hunter HP Recovery Kit 30% and Mysterious Critical Damage Amplifier even if no optional buffs are selected. Only Critical Oil among these five has an editable price. The other four need a current fixed-source price in the snapshot.

- Flasks combine one Combat Elixir and one Utility Elixir. Hero's Set combines Attack Nostrums I and II. Nostrum II can also be selected alone. Guild food, the defense Nostrum and the costless Sweet Mutant Special Potion are excluded. The critical damage amplifier represents alternatives with the same cost.
- Premium Syrup lasts two hours and remains available as legacy stock. Advanced Premium lasts one hour. Its `alternativePrice` uses the cheaper of a direct purchase or two Premium Syrups. Advanced Premium is the standard choice.
- At most one selection is active per `exclusivityGroup` (`syrup` and `heroes-attack`). Essential buffs must be standard and have no conflicts. The engine prorates activations by duration. An unresolved active buff cost blocks net earnings.

## Refreshing an economy snapshot

1. Save dated evidence under `.cache/dungeon-earnings/<date>/prices/`.
2. Copy the current snapshot to a new dated ID. Keep historical snapshots unchanged. Update `asOf`, `reviewedAt` and source records, preserving the original observation dates of carried-forward prices.
3. Enter one positive whole-Ely `unitEly` per gross listing, complete service payment or buff activation. Mark preliminary quotes with `provisional: true`. Use `status: "pending"`, `unitEly: null` and `asOf: null` for missing prices.
4. Append the snapshot to the index and update `currentSnapshotId`. Keep existing local player overrides intact.
5. Run the checks below. Review per-clear and hourly totals, pending quotes, local overrides and restoration of older saves.

## Artwork and sources

All images are served locally. The dungeon banners in `static/images/dungeon-earnings/dungeons/` use official Papaya Play artwork from [Pleroma](https://static.papayaplay.com/static/assets/images/latale/portal/update/stella/bg_map4.jpg), [Emeraldia](https://static.papayaplay.com/static/assets/images/latale/portal/update/mystic_emeralddia/bg_map4.jpg), [Wings of Icarus](https://static.papayaplay.com/static/assets/images/latale/portal/update/bugaboo/bg_map4.jpg), [Rikimo Pelke](https://static.papayaplay.com/static/assets/images/latale/portal/update/devils_whisper/web/page/map/4/thumbnail_1.jpg) and [Amaranth Nova](https://static.papayaplay.com/static/assets/images/commonEvent/loginEvent/latale/maps/map-4.webp).

The five advanced coupon icons in `static/images/dungeon-earnings/rewards/` come from Global `ITEM_3` → `GLOBAL_RES` → `ItemEtc_Icon26` through `ItemEtc_Icon28`. Materials and stones reuse `static/enhancement-calculator/materials/<gameItemId>.png`.

[LaTale Info](https://latale.info/67) provided earlier dungeon references. [Ramu Wiki](https://latale.wiki/buff-items?tab=combat) supplied buff descriptions and icons. The August 7 buff artwork includes [Advanced Premium Syrup](https://latale.wiki/icons/items/170196680.png), [Premium Syrup](https://latale.wiki/icons/items/170195643.png), [Shining Storm Potion](https://latale.wiki/icons/items/170196890.png), [Hero's Attack Nostrum I](https://latale.wiki/icons/royal-simulator/6479b041babe3e47.png) for Hero's Set and [Hero's Attack Nostrum II](https://latale.wiki/icons/royal-simulator/dd449845fa4cc0ba.png). Flasks use the Combat Elixir icon. LaTale names and artwork belong to their respective rights holders.

## Validation

```sh
npm run check:dungeon-earnings
npm run check:dungeon-earnings:release
node --test tests/dungeon-*.test.mjs
```

Both validators check item references, assets, yields, conversion units, preset conflicts and snapshot coverage. Pending income prices and provisional service assumptions produce warnings. Release mode also blocks pending yields and undecided D5 bonuses. The optional [Global check](dungeon-earnings-global.md#checking-a-new-build) requires the matching installed game data.
