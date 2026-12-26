import test from "node:test";
import assert from "node:assert/strict";
import {
  damageRows,
  example,
  profile,
  restore,
  inputRows,
} from "../src/lib/components/spec-rebuild/build.ts";
import * as E from "../src/lib/spec-engine/engine.js";

const pleroma = E.dungeons.find((dungeon) => dungeon.name === "플레로마");
const settings = { backAttackRate: 0, damageMode: "average" };
const changed = (a, b) => inputRows(a, b).filter((row) => row.before !== row.after);

test("the two Pleroma setups use actual power and unrounded dungeon results", () => {
  const base = example();
  const gear = structuredClone(base);
  gear.stats.weaponAttrPlus = 9019;
  gear.stats.critDmgPlus = 5360;
  const snapshot = structuredClone([base, gear]);
  const a = profile(base);
  const b = profile(gear);
  assert.deepEqual([Math.round(a.power), Math.round(b.power)], [1670017, 1724858]);
  assert.deepEqual(
    changed(a, b).map(({ key, before, after }) => [key, before, after]),
    [
      ["weaponAttrPlus", 8685, 9019],
      ["critDmgPlus", 5260, 5360],
    ],
  );
  const rows = damageRows(a, b, pleroma, settings);
  assert.deepEqual(
    rows.map(({ target, kind, before, after }) => [
      target,
      kind,
      Math.round(before),
      Math.round(after),
      Number(((after / before - 1) * 100).toFixed(2)),
    ]),
    [
      ["boss", "direct", 57131950407, 59290498055, 3.78],
      ["boss", "placement", 61105728164, 62859654298, 2.87],
      ["normal", "direct", 74405768148, 76927773834, 3.39],
      ["normal", "placement", 83972724485, 86177557970, 2.63],
    ],
  );
  assert.deepEqual([base, gear], snapshot);
});

test("dungeon and damage options are shared, while each build keeps its own coefficients", () => {
  const a = profile(example());
  const trial = example();
  trial.calculationSettings = {
    ...trial.calculationSettings,
    useCustomDirectHitCoef: true,
    customDirectHitCoef: 3100,
  };
  trial.selectedDungeon = "플레로마";
  const b = profile(trial);
  const options = { damageMode: "maximum", backAttackRate: 47 };
  const rows = damageRows(a, b, pleroma, options);
  assert.equal(rows[0].before, E.calcDirectHitDamage(a.computed, a.directCoef, "boss", options, pleroma));
  assert.equal(rows[0].after, E.calcDirectHitDamage(b.computed, 3100, "boss", options, pleroma));
  assert.notEqual(rows[0].before, rows[0].after);
  assert.equal(rows[1].before, rows[1].after);
  assert.deepEqual(
    changed(a, b).map((row) => row.key),
    ["directCoef"],
  );
  assert.deepEqual(
    damageRows(b, a, pleroma, options),
    rows.map(({ before, after, ...names }) => ({ ...names, before: after, after: before })),
  );
});

test("a missing skill is unavailable until a custom coefficient is provided", () => {
  const base = example(),
    gear = example();
  base.selectedPlacement = gear.selectedPlacement = "";
  base.selectedDirectHit = gear.selectedDirectHit = "";
  gear.calculationSettings.useCustomPlacementCoefs = true;
  gear.calculationSettings.customPlacementWeaponAttrCoef = 42;
  gear.calculationSettings.customPlacementStrMagMult = 1.16;
  gear.calculationSettings.customPlacementTotalMult = 1.325;
  gear.calculationSettings.useCustomDirectHitCoef = true;
  gear.calculationSettings.customDirectHitCoef = 5000;
  for (const row of damageRows(profile(base), profile(gear), pleroma, settings)) {
    assert.ok(Number.isNaN(row.before));
    assert.ok(row.after > 0);
  }
});

test("Phantom Mage comparisons retain physical and magic inputs independently", () => {
  const base = example();
  base.selectedJob = "팬텀메이지";
  const gear = structuredClone(base);
  gear.stats = E.updateHybridCombatStat(gear.stats, "magical", "weaponAttrPlus", 9764);
  const a = profile(base),
    b = profile(gear);
  assert.deepEqual(
    changed(a, b).map((row) => [row.name, row.after]),
    [["Weapon / Element (M)", 9764]],
  );
  assert.equal(
    b.power,
    (b.sideIndicators.physical.combatPower + b.sideIndicators.magical.combatPower) / 2,
  );
  assert.equal(a.sideIndicators.physical.combatPower, b.sideIndicators.physical.combatPower);
  assert.notEqual(a.sideIndicators.magical.combatPower, b.sideIndicators.magical.combatPower);
});

test("legacy partial settings preserve supplied values and apply missing defaults", () => {
  const legacy = {
    stats: { ...example().stats, reference: { level: 230, melee: true, weaponMin: 72 } },
    calculationSettings: { backAttackRate: 11 },
    newEnchant: { critDmg: 100 },
  };
  const restored = restore(legacy);
  assert.equal(restored.calculationSettings.damageMode, "average");
  assert.equal(restored.calculationSettings.backAttackRate, 11);
  assert.equal(restored.newEnchant.critDmg, 100);
  assert.equal(restored.newEnchant.minDmg, 0);
  assert.deepEqual(
    changed(profile(example()), profile(restored)).map((row) => row.key),
    ["level", "melee", "weaponMin"],
  );
});
