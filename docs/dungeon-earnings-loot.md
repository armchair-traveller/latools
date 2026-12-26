# Dungeon Earnings · Global loot verification

Checked the December 24 Global client against blueprint build `2026-12-24_751619c7a829_3`. The tables identify possible rewards, quantities per roll and difficulty conditions. Chapter 13 of the blueprints places drop generation and spawns under server control. A table mean estimates the contents of a chest under the stated assumptions. Actual income also depends on the route, item drop rate, loot allocation, bonuses, salvage and prices.

## Main material chest

Use the following rows to check the [catalog](../static/data/dungeon-earnings/catalog.json). The last column assumes one roll per listed bag, a uniform quantity in the listed range and equal weights for the two materials. The regular chest has the same bag count at D4 and D5. Each row excludes the extra chest purchased with dungeon points.

| Dungeon | INDUN / stage | MOBARRANGE | MOBLOOT | ITEMSET | Bags × units | Mean of each material |
|---|---|---|---|---|---|---:|
| Pleroma | 435 / 601 | 29226 | 810010848 | 150303 | 28 × 4–7 | 77 |
| Emeraldia | 441 / 654 | 30918 | 810011285 | 150312 | 28 × 4–7 | 77 |
| Wings of Icarus | 449 / 684 | 32314 | 810011945 | 150316 | 28 × 4–7 | 77 |
| Rikimo Pelke | 456 / 707 | 32664 | 810012206 | 150318 | 14 × 11–15 | 91 |
| Amaranth Nova | 528 / 714 | 33101 | 810012604 | 150324 | 10 × 11–15 | 65 |

The older four dungeons have historical estimates from players at capped item drop rate. Those estimates include additional sources. Keep them distinct from the regular chest in this table. The Global D4 and D5 rows of `INDUN_DIFFICULTY_RATIO` have `_ItemProbability_Ratio = 100`. Difficulty-specific placements account for extra rewards. Applying a flat D5 multiplier on top would double count the modeled bonus.

## D5 stones and coupons

All five D5-only chests specify three bags. Each bag lists seven ascension stones in slot 2 and one advanced equipment coupon in slot 3, both at the maximum listed probability. This supports a model of **21 stones and 3 advanced coupons** when the D5 chest is collected. Only the advanced coupon has `ITEM_3._Trade = 1`. A coupon requires a separate market quote.

| Dungeon | MOBARRANGE | MOBLOOT | Stone ID | Advanced coupon ID |
|---|---:|---:|---:|---:|
| Pleroma | 29228 | 810010850 | 190148894 | 190148908 |
| Emeraldia | 30917 | 810011284 | 190149194 | 190149196 |
| Wings of Icarus | 32312 | 810011947 | 190149408 | 190149410 |
| Rikimo Pelke | 32666 | 810012208 | 190149598 | 190149597 |
| Amaranth Nova | 33103 | 810012606 | 190149773 | 190149779 |

## Amaranth Nova

The editable starting estimate is **65 of each material at D4** from the regular chest and **78 at D5** with both ore crystals. Replace these values with measured per-clear averages for your route. The default leaves out boss rolls, salvaged equipment, quests and dungeon-point extras.

- **Materials.** Set 150324 has equal weights for Stigmata of the Despairing Demon God (190149769) and Ashen Butterfly of the Despairing Demon God (190149770). Neither raw item is tradable. The tradable **Material Exchange Coupon** (190149775) represents 2,000 units of one material. Its price and conversion cost belong only to this exchange.
- **D5 crystals.** Placements 33199 and 33200 in rooms 6 and 7 map to 810012796 and 810012797. Each lists an 11–15 unit roll on set 150324. Both have zero explicit bomb bags. Assuming one ordinary roll from each crystal adds 26 mixed units on average, or 13 of each material. Check actual collections before treating that assumption as measured. Icarus 32439 and Rikimo 32756 each have one D5 crystal with a 1–15 material roll and a gear roll.
- **Equipment.** Chest 33102 has six gear rolls at both difficulties. Chest 33103 adds three at D5. Set 150325 expands to 150325–150327, each weighted 780 for Kaulini gear and 520 for the untradeable ordinary Equipment Exchange Coupon (190149774). All 39 gear definitions use `ITEM_BREAKUP` 101345, which lists one of each material and a low-weight decoration fragment. Only count salvaged pieces. The [Global Shining patch notes](https://latale.papayaplay.com/latale.do?postid=6605&tp=news.view) explain the ordinary coupon and rare Mythic box.
- **Additional sources.** Kaulini (810012603) lists a six-unit material roll. The repeat quest *Time Toward Hope* (262001063) awards four of each material when turned in. *The Blessed Box* (262001068) grants three ordinary equipment coupons. Do not add these to measured totals already covering the full route.
- **Dungeon points.** Placement 33104 requires the extra chest effect. Placement 33128 requires the Dia Richring effect. The D5 rewards in `D_POINT_MISSION` rows 1–10 depend on time or deaths and include 150–900 Diamond Coins and up to four additional advanced coupons. Keep these conditional rewards separate from a standard clear.

## Recheck after a patch

From the Latools root with the matching local Global client and active blueprint index, inspect the rows for one dungeon at a time. For example, these commands check Nova.

```sh
index=../protorig/blueprints/index
python3 -B "$index/query.py" --ldt-rows INDUN --key 528 --json
python3 -B "$index/query.py" --ldt-rows MOBARRANGE --where _StageID=714 --limit 300 --json
python3 -B "$index/query.py" --ldt-rows MOBLOOT --key 810012604 --key 810012605 --key 810012606 --json
python3 -B "$index/query.py" --ldt-rows ITEMSET --key 150324 --key 150325 --json
```

1. Confirm table hashes against `ldt-schemas.json`. Match `INDUN._Ind_Mapin_Stage` to `MOBARRANGE._StageID`. Check positive counts, difficulty masks (zero means unrestricted, D4 bit 8, D5 bit 16) and `_Point_mob__type`.
2. Join `_MobID` to `MOBLOOT`. Check `_BombDropDefault_Level4` and `_BombDropDefault_Level5` separately. For set drops, follow `ITEMSET_A` → `ITEMSET_B` → `ITEMSET` and inspect all weights before averaging. Check direct rewards, level-specific and limited drops separately.
3. Record actual totals by difficulty with quest turn-ins, point effects, ore crystals and dismantling identified separately. Update the [maintenance notes](dungeon-earnings-maintenance.md) and fixtures when changing assumptions.
