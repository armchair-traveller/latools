"""Read the Global client's localized scenario tables via the blueprint row API."""

import argparse
import json
from pathlib import Path
import re
import sys

from scenario_dialogue import apply_portraits, build_scenes
from scenario_guide import TABLES as GUIDE_TABLES, build_step

ROOT = Path(__file__).resolve().parents[1]
TABLES = ("STORY_QUEST", "STORY_QUESTLIST", "NPCTALK", *GUIDE_TABLES)


def load_tables(blueprints, spf_dir, names=None):
    if names is None:
        names = TABLES
    index = blueprints.resolve() / "index"
    registry = (index / "ldt-schemas.json").resolve(strict=True)
    sys.path.insert(0, str(index))
    import index_core as core

    # Use the same archive selection and overlay precedence as query.py --ldt-rows.
    directory, _ = core.resolve_spf_dir(
        spf_dir=spf_dir, build_dir=registry.parent, repo_root=index.parents[1]
    )
    schemas = json.loads(registry.read_text(encoding="utf-8"))
    hashes = {(t["table_name"], t["spf_archive"]): t["sha256"] for t in schemas["tables"]}
    tables = {}
    sources = {}
    for name in names:
        print(f"Reading {name}.LDT", file=sys.stderr)
        result = core.query_ldt_rows(directory, name, limit=sys.maxsize)
        meta = result["table"]
        if hashes.get((name, meta["spf_archive"])) != meta["sha256"]:
            raise ValueError(f"{name} differs from {schemas['build_id']}. Refresh the blueprint index first.")
        sources[name] = meta["sha256"]
        rows = {row["key"]: row for row in result["rows"]}
        if not rows or len(rows) != meta["nonzero_key_count"]:
            raise ValueError(f"Incomplete or duplicate {name} records")
        tables[name] = rows
    return schemas["build_id"], sources, tables


def assemble(tables, original, portrait_ids):
    # The Korean walkthrough only supplies annotations and the pairing for EN + KO.
    annotations = {step["id"]: step for q in original for step in q["steps"]}
    quests, stories, chapters = [], [], {}
    for row in tables["STORY_QUEST"].values():
        chapter = row["_ChapterNumber"]
        if row["_Category"] == 1:
            if row["_Quest_Type"] == 1:
                chapters[chapter] = row["_Name"]
            continue
        story_id = row["_Quest_Link"]
        listing = tables["STORY_QUESTLIST"][story_id]
        meta = {
            "id": story_id,
            "type": {1: "main", 2: "sub"}[row["_Quest_Type"]],
            "chapter": chapter,
            "order": row["_SectionNumber"],
            "name": row["_Name"],
        }
        steps, dialogue = [], []
        for slot in range(1, 31):
            step_id = listing[f"_QuestID{slot}"]
            if not step_id:
                continue
            if step_id not in annotations:
                raise ValueError(f"Missing walkthrough annotations for Global step {step_id}")
            step = build_step(annotations[step_id], tables)
            steps.append(step)
            dialogue.append({
                "id": step_id, "name": step["name"], "objective": step["objective"],
                "scenes": build_scenes(step_id, tables),
            })
        requirements = re.split(r"\\n|\r?\n", row["_Require_Message"])
        quests.append({
            **meta, "level": row["_Require_Lv"], "ultraLevel": row["_Require_ULv"],
            "requirements": [s.removeprefix("- ") for s in requirements if s.strip()],
            "steps": steps,
        })
        stories.append({**meta, "steps": dialogue})

    # Keep the reader's interleaved main/side order, stable for equal section numbers.
    stories.sort(key=lambda s: (s["chapter"], s["order"]))
    return {
        "quests": quests, "chapters": chapters, "stories": stories,
        "speakers": apply_portraits(tables, portrait_ids, stories),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blueprints", type=Path, default=ROOT.parent / "protorig/blueprints")
    parser.add_argument("--spf-dir")
    args = parser.parse_args()
    build, sources, tables = load_tables(args.blueprints, args.spf_dir)
    guide = json.loads((ROOT / "static/data/scenario/index.json").read_text(encoding="utf-8"))
    portraits = {int(p.stem) for p in (ROOT / "static/npc").glob("*.png") if p.stem.isdecimal()}
    data = assemble(tables, guide["quests"], portraits)
    json.dump({"build": build, "tables": sources, **data}, sys.stdout, ensure_ascii=False)
