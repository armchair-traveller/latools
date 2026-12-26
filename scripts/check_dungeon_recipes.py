"""Compare Dungeon Earnings recipes with the installed Global client. Read only."""

import argparse
from collections import Counter
import json
from pathlib import Path

from global_scenarios import ROOT, load_tables


# Representative ITEM_UPGRADE rows for the sealable variants. See
# docs/dungeon-earnings-global.md for other variants and known exceptions.
UPGRADES = {
    "pleroma-0-to-6": range(80105001, 80105007),
    "pleroma-6-to-7": [80105007],
    "emeraldia-0-to-6": range(120115501, 120115507),
    "emeraldia-6-to-7": [120115507],
    "wings-of-icarus-6-to-7": [10215807],
    "likimo-pelke-6-to-7": [40116007],
    "amaranth-nova-6-to-7": [80105117],
}
# Each NPC_EVENT_DETAIL entry accepts a single type of material.
EXCHANGES = {
    "wings-of-icarus-material-coupon": (400510701, 400510702),
    "rikimo-pelke-material-coupon": (402410601, 402410602),
    "amaranth-nova-material-coupon": (403210701, 403210702),
}


def check(field, actual, expected):
    if actual != expected:
        raise SystemExit(f"{field}: got {actual}, expected {expected}")


def verify(catalog, tables):
    items = {r["id"]: r for r in catalog["rewardItems"]}
    recipes = {r["id"]: r for r in catalog["serviceRecipes"]}
    seals = {r["_SealedItemID"]: r for r in tables["ITEM_SEAL"].values()}
    check("service recipe IDs", recipes.keys(), UPGRADES.keys())
    for name, keys in UPGRADES.items():
        recipe = recipes[name]
        cost = 0
        quantities = Counter()
        result = None
        for key in keys:
            row = tables["ITEM_UPGRADE"][key]
            if result is not None:
                check(f"{name} step {key} input", row["_Main_Item"], result)
            check(f"{name} step {key} success", row["_Probability_Min"], 100)
            result = row["_Result"]
            cost += row["_charge"]
            for slot in range(1, 5):
                material = row[f"_Material{slot}"]
                if material:
                    quantities[material] += row[f"_Material_Count{slot}"]
        inputs = {items[r["itemId"]]["gameItemId"]: r["quantity"] for r in recipe["inputs"]}
        check(f"{name} inputs", inputs, dict(quantities))
        check(f"{name} Ely", recipe["providerElyCostEly"], cost)
        check(f"{name} seal item", seals[result]["_SealItem"], 190171178)
        check(f"{name} locks", recipe["customerSuppliedSealLocks"], seals[result]["_SealItemCnt"])

    materials = {r["gameItemId"]: r for r in items.values() if "marketLotSize" in r}
    checked = set()
    for price_id, keys in EXCHANGES.items():
        rows = [tables["NPC_EVENT_DETAIL"][key] for key in keys]
        coupon = rows[0]["_ItemID"]
        check(f"{price_id} trade flag", tables["ITEM_3"][coupon]["_Trade"], 1)
        for row in rows:
            check(f"{price_id} output", (row["_ItemID"], row["_ItemCount"]), (coupon, 1))
            check(f"{price_id} second ingredient", row["_RequireItem2"], 0)
            material = row["_RequireItem1"]
            item = materials[material]
            checked.add(material)
            check(f"{material} price ID", item["marketPriceItemId"], price_id)
            check(f"{material} lot", item["marketLotSize"], row["_Count1"])
            fee = item["marketConversionCostPerUnitEly"] * item["marketLotSize"]
            check(f"{material} lot fee", fee, row["_ReueireEly"])
    check("converted materials", materials.keys(), checked)
    for item in items.values():
        row = tables["ITEM_3"][item["gameItemId"]]
        check(f"{item['id']} name", item["name"], row["_Name"])
        direct_sale = item["route"] == "market" and "marketLotSize" not in item
        check(f"{item['id']} trade flag", int(direct_sale), row["_Trade"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blueprints", type=Path, default=ROOT.parent / "protorig/blueprints")
    parser.add_argument("--spf-dir")
    args = parser.parse_args()
    build, _, tables = load_tables(
        args.blueprints, args.spf_dir, ("ITEM_UPGRADE", "ITEM_SEAL", "NPC_EVENT_DETAIL", "ITEM_3")
    )
    catalog = ROOT / "static/data/dungeon-earnings/catalog.json"
    verify(json.loads(catalog.read_text(encoding="utf-8")), tables)
    print(f"Verified Global upgrades, output seals and coupon exchanges against {build}.")
