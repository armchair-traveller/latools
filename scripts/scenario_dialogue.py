"""Build localized scenario dialogue from the client's quest and NPC talk tables."""

from collections import Counter, defaultdict


def _dialogue(start, talk, seen):
    # Branches can loop back to a prompt or converge on the same conversation.
    # Expand each row once per scene, retaining every choice's destination.
    lines = []
    key = start
    while key and key not in seen:
        seen.add(key)
        row = talk[key]
        line = {"id": key, "speaker": row.get("_NpcName", ""), "text": row["_Message"]}
        lines.append(line)
        if row["_TalkType"] == 2:
            line["choices"] = [
                {
                    "text": row[f"_Question{i}"],
                    "goto": target,
                    "lines": _dialogue(target, talk, seen),
                }
                for i in range(1, 7)
                if (target := row.get(f"_EventTypeID{i}"))
            ]
            break
        key = row.get("_EventTypeID1")
    return lines


def build_scenes(step_id, tables):
    quest = tables["QUEST_INFO_1"][step_id]
    return [
        {"id": start, "lines": _dialogue(start, tables["NPCTALK"], set())}
        for i in range(1, 7)
        if (start := quest.get(f"_Npc_Talk{i}"))
    ]


def _all_lines(lines):
    for line in lines:
        yield line
        for choice in line.get("choices", []):
            yield from _all_lines(choice["lines"])


def apply_portraits(tables, portrait_ids, stories):
    """Keep a default per name and record line-specific cut-ins when they differ."""
    counts = defaultdict(Counter)
    scenes = (scene for story in stories for step in story["steps"] for scene in step["scenes"])
    appearances = []
    for scene in scenes:
        for line in _all_lines(scene["lines"]):
            name = line["speaker"].strip()
            image = tables["NPCTALK"][line["id"]].get("_CutInImage")
            # The NPC image often stays on screen during the player's turn.
            if not name or name.lower() in {"%s", "%"} or image not in portrait_ids:
                continue
            appearances.append((line, image))
            # Only use a shared portrait for named speakers.
            if not any(c.isalpha() for c in name) or name.startswith("Unknown"):
                continue
            if name not in {"Girl", "Boy", "Woman", "Someone's Voice"}:
                counts[line["speaker"]][image] += 1

    defaults = {name: images.most_common(1)[0][0] for name, images in counts.items()}
    for line, image in appearances:
        if image != defaults.get(line["speaker"]):
            line["portraitId"] = image
    return defaults
