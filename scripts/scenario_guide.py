"""Join Global client quest records to the Korean walkthrough's supplemental directions."""

import json
import re
from pathlib import Path


TABLES = (
    "QUEST_1", "QUEST_INFO_1", "QUEST_REWARD_1", "NPC", "INDUN",
    "ITEM_1", "ITEM_2", "ITEM_3", "GLOBAL_MOB", "PORTAL_DETAIL",
)

# The walkthrough supplies routes, dialogue grants and extra drop sources that
# aren't specified by quest IDs. Resolve their names through client IDs too.
EXTRAS = json.loads(Path(__file__).with_name("scenario-guide-extras.json").read_text(encoding="utf-8"))
PLACES = {name.replace(" ", ""): value for name, value in EXTRAS["places"].items()}


def location_name(label):
    # The game appends a level range to some dungeon and portal menu entries.
    return re.sub(r"\s*[(\[]\*?\s*S?Lv\.[^)\]]*[)\]]$", "", label.strip())


def place(label, tables):
    if not label:
        return ""
    label = label.replace(" ", "")
    area = label.rstrip("0123456789")
    number = label[len(area):]
    name = PLACES[area]
    if isinstance(name, int):
        name = location_name(tables["PORTAL_DETAIL"][name]["_Name"])
    return f"{name} {number}" if number else name


def travel(route, dungeons, tables):
    parts = route["steps"]
    path = ["H", "Move", place(parts[2], tables)] if len(parts) >= 3 else []
    if route["method"] == "dungeon":
        dungeon = dungeons[route["destination"]]
        name, entrance = dungeon["name"], dungeon["entrance"]
        path.append(f"Enter {name} from {entrance}." if entrance else f"Enter through the {name} entrance.")
    else:
        name = place(route["destination"], tables)
        path.extend(EXTRAS["instructions"][part] for part in parts[3:])
    return {"destination": name, "method": route["method"], "steps": path}


def giver(source, tables, step_id):
    if source["npc"] in ("", "???"):
        return source["npc"]
    return tables["QUEST_INFO_1"][step_id]["_NPC_Info2"]


def item(source, tables, count, step_id):
    key = source["id"]
    row = tables["ITEM_1"].get(key) or tables["ITEM_2"].get(key) or tables["ITEM_3"][key]
    result = {"id": key, "name": row["_Name"], "description": row.get("_Description", ""), "count": count}
    if "npc" in source:
        result.update(npc=giver(source, tables, step_id), place=place(source["place"], tables))
    if "obtainedFrom" in source:
        origin = source["obtainedFrom"]
        result["obtainedFrom"] = {
            "questId": origin["questId"],
            "stepName": tables["QUEST_1"][origin["questId"]]["_Name"],
            "npc": giver(origin, tables, origin["questId"]),
            "place": place(origin["place"], tables),
            "method": EXTRAS["instructions"][origin["method"]],
        }
    return result


def build_step(original, tables):
    key = original["id"]
    quest = tables["QUEST_1"][key]
    info = tables["QUEST_INFO_1"][key]
    reward = tables["QUEST_REWARD_1"][quest["_Rank1_ID1"]]
    end_npc = info.get("_NPC_Info1", "")
    if quest.get("_Complete_NPCID"):
        end_npc = tables["NPC"][quest["_Complete_NPCID"]]["_Npcname"]
    elif not end_npc and original["endNpc"]:
        end_npc = EXTRAS["instructions"][original["endNpc"]]

    targets = original["targets"]
    dungeons = {}
    for source in targets["dungeons"]:
        row = tables["INDUN"][source["id"]]
        dungeons[source["name"]] = {
            "id": source["id"], "name": location_name(row["_Ind_String"]),
            "entrance": place(source["entrance"], tables), "partySize": row.get("_Ind_Limit_Member", 0),
        }

    monsters, kills, required = [], {}, {}
    for slot in range(1, 5):
        kind = quest.get(f"_Mission_Type{slot}")
        if kind == 7:
            name = tables["GLOBAL_MOB"][quest[f"_Mission_ID{slot}"]]["_Name"]
            monsters.append(name)
            kills[name] = quest[f"_Mission_Count{slot}"]
        elif kind == 3:
            required[quest[f"_Mission_ID{slot}"]] = quest[f"_Mission_Count{slot}"]
    # A step can combine kill missions with other monsters that drop quest
    # items. Distinct client IDs can refer to the same named monster.
    for index, label in enumerate(targets["monsters"]):
        if label in EXTRAS["monsters"]:
            name = tables["GLOBAL_MOB"][EXTRAS["monsters"][label]]["_Name"]
            if name not in monsters:
                monsters.insert(index, name)

    def items(sources, counts):
        # Preserve the Korean order for side-by-side rendering, including
        # count-less references, but take every mission/reward count from LDT.
        if counts.keys() != {s["id"] for s in sources if s["count"]}:
            raise ValueError(f"Quest {key} item IDs no longer align with the walkthrough")
        # Zero-ID mentions include place names and NPCs, not catalog items.
        return [item(s, tables, counts.get(s["id"], 0), key) for s in sources if s["id"]]

    consumed = {
        quest[f"_Consumption_ItemID{i}"]: quest[f"_Consumption_ItemCount{i}"]
        for i in range(1, 6) if quest.get(f"_Consumption_ItemID{i}")
    }
    rewards = {
        reward[f"_Reward_ItemID{i}"]: reward[f"_Reward_StackCount{i}"]
        for i in range(1, 7) if reward.get(f"_Reward_ItemID{i}")
    }

    return {
        "id": key, "name": quest["_Name"], "objective": info["_Purpose"],
        "missionNote": info.get("_Mission_Note1", ""),
        "startNpc": info.get("_NPC_Info2", ""), "startPlace": info["_Place_Info2"],
        "endNpc": end_npc, "endPlace": info.get("_Place_Info1", ""),
        "targets": {
            "monsters": monsters, "monsterCounts": kills,
            "items": items(targets["items"], required), "dungeons": list(dungeons.values()),
        },
        "travel": [travel(route, dungeons, tables) for route in original["travel"]],
        "notes": [EXTRAS["instructions"][note] for note in original["notes"]],
        "grantedItems": [item(s, tables, s["count"], key) for s in original["grantedItems"]],
        "consumedItems": items(original["consumedItems"], consumed),
        "rewardItems": items(original["rewardItems"], rewards),
    }
