# Global dungeon recipes

Checked December 26 against Global build `2026-12-24_751619c7a829_3`. The client supplies item IDs, upgrade ingredients, Ely fees, output seal costs, trade flags and NPC exchanges. Customer quotes, auction prices, the auction fee and observed drops per clear need independent evidence. See [Dungeon Earnings maintenance](dungeon-earnings-maintenance.md).

## Checking a new build

With the matching Global client and active `../protorig/blueprints` index installed, run this optional check from the project root.

```sh
python3 -B scripts/check_dungeon_recipes.py
```

Use `--blueprints PATH` and `--spf-dir PATH` to override the index parent and game archive directory. The checker uses the same archive selection and table checksum checks as the scenario importer. It compares representative item chains, service costs, output locks and material exchanges with the checked-in catalog. It also verifies that the advanced equipment coupons and material coupons are tradeable. It makes no edits. The app and normal release checks use checked-in data and require no local game installation.

## Upgrade services

For each row below, **each** means the full quantity of **both** listed materials. The final step uses additional stones. `ITEM_UPGRADE._charge` is the provider's cost. The lock count comes from matching the final `_Result` to `ITEM_SEAL._SealedItemID`. It covers sealing the outgoing item once. Customers supply equipment and locks.

| Route | ITEM_UPGRADE keys | Main material IDs | Each | Stone ID × quantity | Ely | Locks |
| --- | --- | --- | ---: | --- | ---: | ---: |
| Pleroma 0→6 | 80105001–80105006 | 190148890, 190148891 | 60 | — | 0 | 10 |
| Pleroma 6→7 | 80105007 | 190148890, 190148891 | 100 | 190148894 × 50 | 200m | 10 |
| Emeraldia 0→6 | 120115501–120115506 | 190149189, 190149190 | 3,839 | — | 600m | 5 |
| Emeraldia 6→7 | 120115507 | 190149189, 190149190 | 999 | 190149194 × 500 | 2b | 10 |
| Wings of Icarus, Grendel 6→7 | 10215807 | 190149403, 190149404 | 1,300 | 190149408 × 500 | 2b | 50 |
| Rikimo Pelke, Belial 6→7 | 40116007 | 190149591, 190149592 | 1,300 | 190149598 × 500 | 2b | 50 |

The Pleroma final step matches 72 of 73 variants. `81205007` (Lucent Annihilation of Praise) costs **10** of each material with the same stone count and fee. The estimate uses the common recipe. Grendel and Belial have seal records. The cheaper Icarus and Mirror variants lack matching records for their final items.

## Amaranth Nova

Both weapon families consume Stigmata (`190149769`), Ashen Butterfly (`190149770`) and, on the last step, Kaulini's Stone of Ascension (`190149773`). The calculator uses the sealable Kaulini 6→7 recipe on D5 with a player-supplied customer payment. The other costs are for reference.

| Family | ITEM_UPGRADE keys | 0→6 | 6→7 | Output locks at +6 / +7 |
| --- | --- | --- | --- | --- |
| Kaulini | 80105111–80105117 | 6,300 each + 600m | 1,700 each + 999 stones + 2b | 40 / 50 |
| Severance | 80105101–80105107 | 3,150 each + 600m | 850 each + 500 stones + 2b | No seal records |

Nova's advanced equipment coupon (`190149779`) is tradeable. NPC exchange rows `403210601–403210603` offer 30 of either material or five stones. A coupon sold at auction cannot also contribute redeemed materials. The ordinary equipment coupon (`190149774`) is bound and redeems for ten of either material.

## Material coupons

Each of the two exchange rows takes **2,000 of a single material** and 100m Ely. Combining 1,000 of each does not qualify. Per-material values spread the cost across a complete lot, so earnings accrue as an estimate before an actual sale is possible.

| Dungeon | NPC_EVENT_DETAIL rows | Tradeable output ID |
| --- | --- | --- |
| Wings of Icarus | 400510701, 400510702 | 190149677 |
| Rikimo Pelke | 402410601, 402410602 | 190149646 |
| Amaranth Nova | 403210701, 403210702 | 190149775 |

At the provisional Nova quote of **10b gross**, the 1% auction fee and 100m conversion fee leave **9.8b per lot**, or **4.9m per material**. Store the gross price once. Pleroma and Emeraldia have no equivalent exchange in this build.
