import * as E from "../../spec-engine/engine.js";
export type Workspace = {
  stats: E.BaseStats;
  selectedSummon: string;
  selectedJob: string;
  selectedDirectHit: string;
  directHitLevel: number;
  selectedPlacement: string;
  placementLevel: number;
  selectedDungeon: string;
  hpBase: E.HpBase;
  directHitIndicatorCoef: number;
  summonIndicatorReflection: number;
  oldEnchant: E.EnchantOption;
  newEnchant: E.EnchantOption;
  calculationSettings: E.CalculationSettings;
};
export function example(): Workspace {
  return {
    stats: structuredClone(E.DEFAULT_BASE_STATS),
    selectedSummon: "초신수",
    selectedJob: "스타시커",
    selectedDirectHit: "DS-DR",
    directHitLevel: 0,
    selectedPlacement: "엘메이",
    placementLevel: 0,
    selectedDungeon: "이카로스의 날개",
    hpBase: { ...E.DEFAULT_HP_BASE },
    directHitIndicatorCoef: E.HIT_INDICATOR_DIRECT_COEF,
    summonIndicatorReflection: E.HIT_INDICATOR_SUMMON_REFLECTION,
    oldEnchant: { ...E.DEFAULT_ENCHANT_OPTION },
    newEnchant: { ...E.DEFAULT_ENCHANT_OPTION },
    calculationSettings: { ...E.DEFAULT_SPEC_CALCULATION_SETTINGS },
  };
}

/** Older exports can omit optional settings. Keep the validated stat block intact. */
export function restore(data: Partial<Workspace>): Workspace {
  const defaults = example();
  return {
    ...defaults,
    ...data,
    hpBase: { ...defaults.hpBase, ...data.hpBase },
    calculationSettings: { ...defaults.calculationSettings, ...data.calculationSettings },
    oldEnchant: { ...defaults.oldEnchant, ...data.oldEnchant },
    newEnchant: { ...defaults.newEnchant, ...data.newEnchant },
  };
}

export function profile(build: Workspace) {
  const {
    selectedJob: job,
    selectedDirectHit: direct,
    selectedPlacement: summon,
    stats,
    calculationSettings: settings,
  } = build;
  const directSkill = E.findDirectHitSkill(job, direct) ?? E.findDirectHitSkill("직업 공용", direct);
  const placementSkill = E.findPlacementSkill(job, summon) ?? E.findPlacementSkill("직업 공용", summon);
  const directCoef = E.resolveDirectHitCoef(
    (directSkill?.baseCoef ?? 0) + (directSkill?.levelIncrease ?? 0) * build.directHitLevel,
    settings,
  );
  const placement = E.resolvePlacementCoefs(
    E.calcPlacementSkillCoefficients(placementSkill, build.placementLevel, stats.placementCoreLevel),
    settings,
  );
  const bonuses = E.findSpecSummon(build.selectedSummon)?.bonuses;
  const hybrid = job === "팬텀메이지";
  const computed = E.aggregateStats(stats, bonuses, hybrid);
  const computedSides = E.aggregateCombatSides(stats, bonuses);
  const indicator = (s: E.ComputedStats, physical: boolean) =>
    E.calcHitIndicatorSummary(s, physical, build.directHitIndicatorCoef, build.summonIndicatorReflection);
  const indicators = indicator(computed, stats.isPhysicalJob);
  const sideIndicators = {
    physical: indicator(computedSides.physical, true),
    magical: indicator(computedSides.magical, false),
  };
  const power = hybrid
    ? (sideIndicators.physical.combatPower + sideIndicators.magical.combatPower) / 2
    : indicators.combatPower;
  return {
    build,
    hybrid,
    directSkill,
    placementSkill,
    directCoef,
    placement,
    computed,
    computedSides,
    indicators,
    sideIndicators,
    power,
  };
}

export type Profile = ReturnType<typeof profile>;

/** Both builds face the same monsters, retaining their own skill coefficients. */
export function damageRows(a: Profile, b: Profile, dungeon: E.Dungeon, options: E.DamageOptions) {
  return (["boss", "normal"] as const).flatMap((target) =>
    (["direct", "placement"] as const).map((kind) => {
      function calculate(p: Profile) {
        const settings = p.build.calculationSettings;
        if (kind === "direct")
          return p.directSkill || settings.useCustomDirectHitCoef
            ? E.calcDirectHitDamage(p.computed, p.directCoef, target, options, dungeon)
            : NaN;
        const { weaponAttrCoef, strMagMult, totalMult } = p.placement;
        return p.placementSkill || settings.useCustomPlacementCoefs
          ? E.calcPlacementDamage(
              p.computed,
              weaponAttrCoef,
              strMagMult,
              totalMult,
              target,
              options,
              dungeon,
            )
          : NaN;
      }
      return { target, kind, before: calculate(a), after: calculate(b) };
    }),
  );
}

export const bonusRows = [
  ["Strength / Magic", "strMagPlus", "strMagPercent"],
  ["Weapon / Element", "weaponAttrPlus", "weaponAttrPercent"],
  ["Normal monster damage", "normalExtraDmgPlus", "normalExtraDmgPercent"],
  ["Boss monster damage", "bossExtraDmgPlus", "bossExtraDmgPercent"],
  ["Critical damage", "critDmgPlus", "critDmgPercent"],
  ["Minimum damage", "minDmgPlus", "minDmgPercent"],
  ["Maximum damage", "maxDmgPlus", "maxDmgPercent"],
  ["Fixed damage", "fixedDmgPlus", "fixedDmgPercent"],
] as const;

export function inputRows(a: Profile, b: Profile) {
  const physical = a.build.stats.isPhysicalJob && b.build.stats.isPhysicalJob;
  const magical = !a.build.stats.isPhysicalJob && !b.build.stats.isPhysicalJob;
  const split = a.hybrid || b.hybrid;
  const rows: { name: string; key: string; before: number; after: number }[] = [];
  function add(name: string, key: string, before: number, after: number) {
    rows.push({ name, key, before, after });
  }
  function statsFor(p: Profile, side?: E.CombatSide) {
    if (!side) return p.build.stats;
    if (p.hybrid) return E.baseStatsForSide(p.build.stats, side);
    if ((side === "physical") === p.build.stats.isPhysicalJob) return p.build.stats;
    return undefined;
  }
  function push(name: string, key: E.BaseStatKey, shared = false) {
    const sides: (E.CombatSide | undefined)[] = split && !shared ? ["physical", "magical"] : [undefined];
    for (const side of sides) {
      add(
        side ? name + (side === "physical" ? " (P)" : " (M)") : name,
        key,
        statsFor(a, side)?.[key] ?? Number.NaN,
        statsFor(b, side)?.[key] ?? Number.NaN,
      );
    }
  }
  for (const [name, key, pct] of bonusRows) {
    const shared = key.includes("Extra");
    const display =
      key === "weaponAttrPlus" && !split
        ? physical
          ? "Weapon attack"
          : magical
            ? "Elemental intensity"
            : name
        : name;
    push(display, key, shared);
    push(display + " %", pct, shared);
  }
  push("Stat efficiency %", "strMagEfficiency");
  push("Penetration %", "penetration");
  push("Back attack damage", "backAttackDmg");
  push("Normal domination %", "normalDomination", true);
  push("Boss domination %", "bossDomination", true);
  push("Placement core level", "placementCoreLevel", true);
  for (const [name, key] of [
    ["Direct skill level", "directHitLevel"],
    ["Placement skill level", "placementLevel"],
    ["Indicator coefficient", "directHitIndicatorCoef"],
    ["Summon stat reflection %", "summonIndicatorReflection"],
  ] as const) {
    add(name, key, a.build[key], b.build[key]);
  }
  if (
    a.build.calculationSettings.useCustomDirectHitCoef ||
    b.build.calculationSettings.useCustomDirectHitCoef
  )
    add("Direct coefficient", "directCoef", a.directCoef, b.directCoef);
  if (
    a.build.calculationSettings.useCustomPlacementCoefs ||
    b.build.calculationSettings.useCustomPlacementCoefs
  ) {
    for (const [key, name] of [
      ["weaponAttrCoef", "Placement weapon"],
      ["strMagMult", "Placement stat"],
      ["totalMult", "Placement total"],
    ] as const)
      add(name, key, a.placement[key], b.placement[key]);
  }
  const baseA = E.referenceInput(a.computed, "normal");
  const baseB = E.referenceInput(b.computed, "normal");
  for (const [name, key] of [
    ["Character level", "level"],
    ["Close range enabled", "melee"],
    ["Close range damage", "meleeDamage"],
    ["Status enabled", "status"],
    ["Status damage", "statusDamage"],
  ] as const) {
    add(name, key, Number(baseA[key]), Number(baseB[key]));
  }
  // With no explicit lower roll the engine uses maximum weapon attack.
  if (
    a.build.stats.reference?.weaponMin !== undefined ||
    b.build.stats.reference?.weaponMin !== undefined
  ) {
    add("Minimum weapon attack", "weaponMin", baseA.weaponMin, baseB.weaponMin);
  }
  return rows;
}
