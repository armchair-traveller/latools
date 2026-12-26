<script lang="ts">
  import { onMount } from "svelte";
  import { afterNavigate, goto } from "$app/navigation";
  import { page } from "$app/state";
  import FolderOpen from "@lucide/svelte/icons/folder-open";
  import Download from "@lucide/svelte/icons/download";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Ellipsis from "@lucide/svelte/icons/ellipsis";
  import X from "@lucide/svelte/icons/x";
  import Sliders from "@lucide/svelte/icons/sliders-horizontal";
  import Upload from "@lucide/svelte/icons/upload";
  import { remember } from "#lib/library.svelte.ts";
  import ToolTitle from "#lib/components/tool-title.svelte";
  import BuildComparison from "#lib/components/spec-rebuild/BuildComparison.svelte";
  import { type Workspace, example, restore, profile } from "#lib/components/spec-rebuild/build.ts";
  import { fmt, compact, percent, ratio, label, skillLabel } from "#lib/components/spec-rebuild/format.ts";
  import { updateActualField } from "#lib/spec-engine/actual-fields.ts";
  import { summarizeStats, efficiencyBasis, scaleEfficiency } from "#lib/spec-engine/summary.ts";
  import * as Tooltip from "#lib/components/ui/tooltip/index.ts";
  import * as E from "#lib/spec-engine/engine.js";
  import {
    readSaves,
    readDraft,
    writeDraft,
    saveSpec,
    deleteSave,
    parseSpecImport,
    downloadSpec,
    exportReport,
    type SavedSpec,
  } from "#lib/spec-engine/persistence.ts";
  import NumberField from "#lib/components/spec-rebuild/NumberField.svelte";
  import Help from "#lib/components/spec-rebuild/Help.svelte";
  import StatPanels from "#lib/components/spec-rebuild/StatPanels.svelte";
  import EnchantDetails from "#lib/components/spec-rebuild/EnchantDetails.svelte";
  const defaults = example();
  let workspace = $state<Workspace>(example());
  let activeTab = $state("basic");
  let draftReady = $state(false);
  let advanced = $state(false);
  let wide = $state(false);
  let saveDialog: HTMLDialogElement;
  let exportDialog: HTMLDialogElement;
  let changeDialog: HTMLDialogElement;
  let proposed = $state<{ question: string; action: string; apply: () => void }>();
  function propose(question: string, action: string, apply: () => void) {
    proposed = { question, action, apply };
    changeDialog.showModal();
  }
  let moreDialog: HTMLDialogElement;
  let saveError = $state("");
  let pending = $state<{ id: string; action: "load" | "delete" }>();
  let left = $state("");
  let right = $state("");
  let linked = $state("");

  let reportBusy = $state(false);
  let message = $state("");
  let saves = $state<SavedSpec[]>([]);
  let linkedSave = $derived(
    saves.find((s) => s.id === linked && (!left || !right) && (s.id === left || s.id === right)),
  );
  let draftError = $state("");
  let saveName = $state("");
  let draftName = $state("");

  let skillJob = $state(E.jobs[0]);
  let skillQuery = $state("");
  function matchSkill(skill: E.PlacementSkill | E.DirectHitSkill) {
    return (
      skill.job === skillJob &&
      [skillLabel(skill), skill.name, ...skill.legacyNames].some((name) =>
        name.toLocaleLowerCase().includes(skillQuery.trim().toLocaleLowerCase()),
      )
    );
  }
  let measuredDamage = $state(0);
  let bossSummary = $state(true);
  let actualBoss = $state(true);
  let actualSide = $state<E.CombatSide>("physical");
  let showFormula = $state(false);
  let importOpen = $state(false);
  let importText = $state("");
  let reportElement: HTMLDivElement;
  const tabs = [
    { key: "basic", label: "My build" },
    { key: "compare", label: "Compare builds" },
    { key: "enchant", label: "Enchants" },
    { key: "setting", label: "Allocation" },
    { key: "efficiency", label: "Efficiency" },
    { key: "skills", label: "Skills" },
    { key: "actual", label: "Actual damage" },
  ];
  const moreTabActive = $derived(tabs.slice(3).some((t) => t.key === activeTab));
  let stats = $derived(workspace.stats);
  let settings = $derived(workspace.calculationSettings);
  let directSkills = $derived(E.directHitSkills.filter((s) => s.job === workspace.selectedJob));
  let placementSkills = $derived(E.placementSkills.filter((s) => s.job === workspace.selectedJob));
  let current = $derived(profile(workspace));
  let {
    directSkill,
    placementSkill,
    directCoef,
    placement,
    hybrid,
    computedSides,
    computed,
    indicators,
  } = $derived(current);
  let dungeonBase = $derived(
    E.dungeons.find((d) => d.name === workspace.selectedDungeon) ?? E.dungeons[0],
  );
  let dungeon = $derived(E.resolveDungeon(dungeonBase, settings));
  let damageOptions = $derived({
    damageMode: settings.damageMode,
    backAttackRate: settings.backAttackRate,
  });
  let placementPrediction = $derived(
    E.calcPlacementDamage(
      computed,
      placement.weaponAttrCoef,
      placement.strMagMult,
      placement.totalMult,
      "boss",
      damageOptions,
      dungeon,
    ),
  );
  let comparison = $derived.by(() => {
    const fallback = {
      stats: computed,
      coefs: {
        directHitCoef: directCoef,
        placementStrMagMult: placement.strMagMult,
        placementTotalMult: placement.totalMult,
      },
    };
    try {
      const changed = E.applyEnchantDelta(computed, workspace.oldEnchant, workspace.newEnchant);
      const coefs = E.calcEnchantAdjustedCoefficients(
        directCoef,
        placement.strMagMult,
        placement.totalMult,
        workspace.oldEnchant,
        workspace.newEnchant,
        {
          directHit: directSkill?.levelIncrease ?? 0,
          placementStrMag: placementSkill?.levelStrMagMult ?? 0,
          placementTotal: placementSkill?.levelTotalMult ?? 0,
        },
      );
      E.calcDirectHitDamage(changed, coefs.directHitCoef, "boss", damageOptions, dungeon);
      E.calcPlacementDamage(
        changed,
        placement.weaponAttrCoef,
        coefs.placementStrMagMult,
        coefs.placementTotalMult,
        "boss",
        damageOptions,
        dungeon,
      );
      return { stats: changed, coefs, error: "" };
    } catch {
      return {
        ...fallback,
        error:
          "These equipped options exceed the entered stats, or produce an invalid skill coefficient. Check the current and replacement options.",
      };
    }
  });
  let adjusted = $derived(comparison.stats);
  let adjustedCoefs = $derived(comparison.coefs);
  let adjustedIndicators = $derived(
    E.calcHitIndicatorSummary(
      adjusted,
      stats.isPhysicalJob,
      workspace.directHitIndicatorCoef,
      workspace.summonIndicatorReflection,
    ),
  );
  let settingComparison = $derived(
    E.compareSettings(
      computed,
      directCoef,
      placement,
      dungeon,
      settings.damageMode === "average",
      settings.backAttackRate,
    ),
  );
  let actualInput = $derived({
    ...E.referenceInput(
      hybrid ? computedSides[actualSide] : computed,
      actualBoss ? "boss" : "normal",
      dungeon,
      directCoef,
      placementSkill || settings.useCustomPlacementCoefs ? placement : undefined,
    ),
    backAttack: settings.backAttackRate >= 100,
  });
  let actualDamage = $derived(E.calculateReferenceDamage(actualInput));
  let hpComparison = $derived(
    E.calcHpComparison(workspace.hpBase, workspace.oldEnchant, workspace.newEnchant),
  );
  const enchantRows = [
    ["Minimum damage", "minDmg"],
    ["Maximum damage", "maxDmg"],
    ["Critical damage", "critDmg"],
    ["Final minimum damage", "finalMinDmg"],
    ["Final maximum damage", "finalMaxDmg"],
    ["Final critical damage", "finalCritDmg"],
    ["Strength / Magic / All stats", "strMagAll"],
    ["Strength / Magic / All stats %", "strMagAllPercent"],
    ["Strength / Magic efficiency %", "strMagEfficiency"],
    ["Weapon attack / Element", "weaponAttr"],
    ["Weapon attack / Element %", "weaponAttrPercent"],
    ["Fixed damage", "fixedDmg"],
    ["Fixed damage %", "fixedDmgPercent"],
    ["Normal damage %", "normalDmgPercent"],
    ["Boss damage %", "bossDmgPercent"],
    ["Normal domination", "normalDomination"],
    ["Boss domination", "bossDomination"],
    ["Back attack damage", "backAttackDmg"],
    ["Direct hit skill level", "directHitSkillLevel"],
    ["Placement skill level", "placementSkillLevel"],
    ["HP %", "hpPercent"],
    ["Stamina", "stamina"],
  ];
  const statRows = [
    ["Strength / Magic", "strMag"],
    ["Weapon attack / Element", "weaponAttr"],
    ["Fixed damage", "fixedDmg"],
    ["Critical damage", "critDmg"],
    ["Minimum damage", "minDmg"],
    ["Maximum damage", "maxDmg"],
    ["Normal domination", "normalDomination"],
    ["Boss domination", "bossDomination"],
    ["Normal extra damage", "normalExtraDmg"],
    ["Boss extra damage", "bossExtraDmg"],
  ];
  const settingKeys = [
    "current",
    "extremeWeapon",
    "weapon",
    "balanced",
    "strMag",
    "extremeStrMag",
  ] as const;
  const settingLabels = [
    "Current",
    "Extreme weapon",
    "Weapon balance",
    "Balanced",
    "Stat balance",
    "Extreme stats",
  ];
  const damageRows = [
    ["Normal direct hit", "normalDirect"],
    ["Boss direct hit", "bossDirect"],
    ["Normal placement", "normalPlacement"],
    ["Boss placement", "bossPlacement"],
  ] as const;
  const defenseRows = [
    ["Normal defense", "customNormalDefense"],
    ["Boss defense", "customBossDefense"],
    ["Normal damage reduction", "customNormalDmgReduction"],
    ["Boss damage reduction", "customBossDmgReduction"],
    ["Normal reduction %", "normalGuard"],
    ["Boss reduction %", "bossGuard"],
    ["Normal critical resistance %", "normalElasticity"],
    ["Boss critical resistance %", "bossElasticity"],
  ] as const;
  const rangeRows = [
    ["Direct · Noncritical", "directNoncrit"],
    ["Direct · Critical", "directCrit"],
    ["Summon · Noncritical", "summonNoncrit"],
    ["Summon · Critical", "summonCrit"],
  ] as const;
  let currentRatio = $derived(
    settingComparison.budget ? (computed.strMag / 100 / settingComparison.budget) * 100 : 0,
  );
  let efficiencyGroups = $derived.by(() => {
    const values = (kind: string, scenario: E.Scenario) =>
      kind === "direct"
        ? scenario === "theory"
          ? E.calcDirectHitEfficiencyTheory(computed, directCoef, settings.backAttackRate)
          : E.calcDirectHitEfficiencyDungeon(
              computed,
              directCoef,
              dungeon,
              scenario,
              settings.backAttackRate,
            )
        : scenario === "theory"
          ? E.calcPlacementEfficiencyTheory(
              computed,
              placement.weaponAttrCoef,
              placement.strMagMult,
              settings.backAttackRate,
            )
          : E.calcPlacementEfficiencyDungeon(
              computed,
              placement.weaponAttrCoef,
              placement.strMagMult,
              dungeon,
              scenario,
              settings.backAttackRate,
            );
    return ["direct", "placement"].map((kind) => ({
      kind,
      rows: (["theory", "normal", "boss"] as E.Scenario[]).map((scenario) => ({
        scenario,
        values: values(kind, scenario),
      })),
    }));
  });
  let statSummary = $derived(summarizeStats(computed, bossSummary));
  let conversionRows = $derived(
    statSummary.rows.map((r) => [r.label + " = " + r.equivalent, r.value] as [string, number]),
  );
  let changedConversion = $derived(
    summarizeStats(adjusted, bossSummary).rows.map(
      (r) => [r.label + " = " + r.equivalent, r.value] as [string, number],
    ),
  );
  let conditionalContribution = $derived(
    statSummary.conditional.map((r) => ({
      name: r.label,
      value: r.value * 100,
    })),
  );
  let basicContribution = $derived(
    statSummary.baseStats.map((r) => ({ name: r.label, value: r.value * 100 })),
  );
  let damageComparisons = $derived.by(() => {
    const rows: { label: string; before: number; after: number }[] = [];
    for (const kind of ["direct", "placement"])
      for (const context of [
        { scenario: "theory", theory: true, label: "Theoretical normal" },
        { scenario: "boss", theory: true, label: "Theoretical boss" },
        { scenario: "normal", theory: false, label: "Dungeon normal" },
        { scenario: "boss", theory: false, label: "Dungeon boss" },
      ] as { scenario: E.Scenario; theory: boolean; label: string }[]) {
        const scenario = context.scenario;
        const target = context.theory ? undefined : dungeon;
        const before =
          kind === "direct"
            ? E.calcDirectHitDamage(computed, directCoef, scenario, damageOptions, target)
            : E.calcPlacementDamage(
                computed,
                placement.weaponAttrCoef,
                placement.strMagMult,
                placement.totalMult,
                scenario,
                damageOptions,
                target,
              );
        const after =
          kind === "direct"
            ? E.calcDirectHitDamage(
                adjusted,
                adjustedCoefs.directHitCoef,
                scenario,
                damageOptions,
                target,
              )
            : E.calcPlacementDamage(
                adjusted,
                placement.weaponAttrCoef,
                adjustedCoefs.placementStrMagMult,
                adjustedCoefs.placementTotalMult,
                scenario,
                damageOptions,
                target,
              );
        rows.push({
          label: `${kind === "direct" ? "Direct" : "Placement"} · ${context.label}`,
          before,
          after,
        });
      }
    return rows;
  });
  function changeJob(job: string) {
    workspace.selectedJob = job;
    workspace.selectedDirectHit = E.directHitSkills.find((s) => s.job === job)?.name ?? "";
    workspace.selectedPlacement = E.placementSkills.find((s) => s.job === job)?.name ?? "";
    workspace.directHitLevel = 0;
    workspace.placementLevel = 0;
  }
  function resetStats() {
    workspace.stats = {
      ...E.DEFAULT_BASE_STATS,
      ...Object.fromEntries(
        Object.entries(E.DEFAULT_BASE_STATS)
          .filter(([, value]) => typeof value === "number")
          .map(([key]) => [key, 0]),
      ),
    };
    workspace.selectedSummon = "없음";
    message = "Status inputs reset.";
  }
  function loadExample() {
    workspace = example();
    draftName = "";
    message = "Wiki test data loaded.";
  }
  function fillDungeon() {
    Object.assign(settings, {
      customNormalDefense: dungeonBase.normalDefense,
      customBossDefense: dungeonBase.bossDefense,
      customNormalDmgReduction: dungeonBase.normalDmgReduction,
      customBossDmgReduction: dungeonBase.bossDmgReduction,
      normalGuard: dungeonBase.normalGuard ?? 0,
      bossGuard: dungeonBase.bossGuard ?? 0,
      normalElasticity: dungeonBase.normalElasticity ?? 0,
      bossElasticity: dungeonBase.bossElasticity ?? 0,
    });
  }

  function defaultPair() {
    left = saves[1]?.id ?? "";
    right = saves[0]?.id ?? "";
  }
  function clearLink() {
    linked = "";
    const current = page.shallow?.url ?? page.url;
    if (!current.searchParams.has("build")) return;
    const url = new URL(current.href);
    url.searchParams.delete("build");
    void goto(url, { shallow: true, replace: true, state: page.state });
  }
  function tab(key: string) {
    if (key !== "compare") clearLink();
    if (key === "skills" && activeTab !== "skills") {
      skillJob = workspace.selectedJob;
      skillQuery = "";
    }
    if (key === "compare" && left === right) defaultPair();
    activeTab = key;
    message = "";
  }
  function manage() {
    pending = undefined;
    saveError = "";
    saveDialog.showModal();
  }
  function save() {
    try {
      saves = saveSpec(saveName.trim() || "My specification", $state.snapshot(workspace));
      draftName = saves[0]?.name ?? "";
      saveName = "";
      defaultPair();
      clearLink();
      saveError = "";
      message = "Build saved on this device.";
    } catch (e) {
      saveError = e instanceof Error ? e.message : "Unable to save.";
    }
  }
  function requestLoad(id: string) {
    manage();
    pending = { id, action: "load" };
  }
  function confirmAction() {
    const target = saves.find((s) => s.id === pending?.id);
    if (!target) return;
    if (pending?.action === "load") {
      workspace = restore($state.snapshot(target.data));
      draftName = target.name;
      tab("basic");
      message = "Loaded " + target.name + ".";
      saveDialog.close();
    } else {
      try {
        saves = deleteSave(target.id);
        if (left === target.id || right === target.id) defaultPair();
        if (linked === target.id) clearLink();
        saveError = "";
        message = "Saved build deleted.";
      } catch (e) {
        saveError = e instanceof Error ? e.message : "Unable to delete.";
      }
    }
    pending = undefined;
  }
  function compareWith(id: string) {
    if (linked && id !== linked && (page.shallow?.url ?? page.url).searchParams.get("build") === linked) clearLink();
    tab("compare");
    left = "";
    right = id;
    linked = id;
    saveDialog.close();
  }
  function exportJson(saved?: SavedSpec) {
    try {
      downloadSpec(
        $state.snapshot(saved?.data ?? workspace),
        saved?.name || saveName || draftName || "specification",
      );
      exportDialog.close();
      message = "JSON exported.";
    } catch (error) {
      const text = error instanceof Error ? error.message : "Export failed.";
      if (saved) saveError = text;
      else {
        message = text;
        exportDialog.close();
      }
    }
  }
  function applyImport() {
    try {
      const incoming = parseSpecImport(importText);
      propose("Apply these stats to your current draft?", "Apply stats", () => {
        workspace = restore({ ...$state.snapshot(workspace), ...incoming });
        draftName = "";
        tab("basic");
        saveDialog.close();
        importOpen = false;
        importText = "";
        message = "Imported stats applied.";
      });
    } catch (e) {
      const text = e instanceof Error ? e.message : "Import failed.";
      if (saveDialog.open) saveError = text;
      else message = text;
    }
  }
  async function importFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error("The JSON file is too large (maximum 2 MB).");
      importText = await file.text();
      applyImport();
    } catch (e) {
      const text = e instanceof Error ? e.message : "Unable to open the file.";
      if (saveDialog.open) saveError = text;
      else message = text;
    } finally {
      input.value = "";
    }
  }
  async function report(format: "png" | "pdf") {
    exportDialog.close();
    reportBusy = true;
    try {
      await exportReport(reportElement, format);
      message = `${format.toUpperCase()} report exported.`;
    } catch (e) {
      message = e instanceof Error ? e.message : "Export failed.";
    } finally {
      reportBusy = false;
    }
  }
  function setReference(key: string, value: number | boolean | string) {
    workspace = updateActualField(workspace, key, value, actualBoss, hybrid ? actualSide : undefined);
  }
  const actualGroups = [
    {
      title: "Attacker",
      fields: [
        ["Character level", "level"],
        ["Strength / Magic", "mainStat"],
        ["Strength / Magic efficiency %", "efficiency"],
        ["Minimum weapon attack", "weaponMin"],
        ["Maximum weapon / Element", "weaponMax"],
        ["Penetration %", "penetration"],
        ["Fixed damage", "fixedDamage"],
      ],
    },
    {
      title: "Skill / Summon",
      fields: [
        ["Direct skill coefficient", "directCoef"],
        ["Summon stat multiplier %", "summonScale"],
        ["Summon attack coefficient", "summonCoef"],
      ],
    },
    {
      title: "Damage options",
      fields: [
        ["Minimum damage +", "minRaw"],
        ["Final minimum damage %", "minFinal"],
        ["Maximum damage +", "maxRaw"],
        ["Final maximum damage %", "maxFinal"],
        ["Critical damage +", "critRaw"],
        ["Final critical damage %", "critFinal"],
        ["Back attack damage", "backAttackDamage"],
        ["Close range damage", "meleeDamage"],
        ["Status damage", "statusDamage"],
      ],
    },
    {
      title: "Monster",
      fields: [
        ["Defense / Resistance", "defense"],
        ["Damage reduction", "damageReduction"],
        ["Damage reduction %", "guard"],
        ["Critical resistance %", "elasticity"],
        ["Monster extra damage", "extraDamage"],
        ["Monster domination %", "domination"],
      ],
    },
  ];
  function referenceLabel() {
    return efficiencyBasis(computed, settings).label.replace(" 1%", "");
  }
  function efficiencyValue(
    values: E.EfficiencyResult,
    key: string,
    _scenario: E.Scenario,
    _inverse = false,
  ) {
    return scaleEfficiency(values, efficiencyBasis(computed, settings).ratio)[
      key as keyof E.EfficiencyResult
    ];
  }
  function breakthrough(scenario: "normal" | "boss") {
    const opts = { damageMode: "average" as const, backAttackRate: 0 };
    const ordinary = E.calcDirectHitDamage(computed, directCoef, scenario, opts, dungeon);
    const theory = E.calcDirectHitDamage(
      computed,
      directCoef,
      scenario === "boss" ? "boss" : "theory",
      opts,
    );
    return theory ? (ordinary / theory) * 100 : 0;
  }
  function updateActual(key: string, value: number) {
    try {
      workspace = updateActualField(workspace, key, value, actualBoss, hybrid ? actualSide : undefined);
    } catch (e) {
      message = e instanceof Error ? e.message : "Invalid value.";
    }
  }

  onMount(() => {
    const draft = readDraft();
    if (draft) {
      workspace = restore(draft.data);
      if (tabs.some((t) => t.key === draft.tab)) activeTab = draft.tab;
    }
    try {
      saves = readSaves();
      defaultPair();
    } catch (e) {
      message = e instanceof Error ? e.message : "Local saves unavailable.";
    }
    skillJob = workspace.selectedJob;
    draftReady = true;
  });
  afterNavigate(({ to, shallow }) => {
    if (shallow) return;
    const key = to?.url.searchParams.get("build");
    if (!key) {
      linked = "";
      return;
    }
    const saved = saves.find((s) => s.id === key) ?? saves.find((s) => s.name === key);
    if (!saved) {
      linked = "";
      message = "This build isn’t saved on this device.";
      return;
    }
    compareWith(saved.id);
  });

  $effect(() => {
    if (!draftReady) return;
    remember("specification", {
      title: label(workspace.selectedJob),
      detail: label(dungeon.name) + " · " + fmt(current.power) + " power",
    });
    try {
      writeDraft($state.snapshot(workspace), activeTab);
      draftError = "";
    } catch (e) {
      draftError = e instanceof Error ? e.message : "Local storage is unavailable.";
    }
  });
</script>

<svelte:head>
  <title>Spec Analyzer · LaTale Tools</title><meta
    name="description"
    content="Analyze LaTale stats, damage efficiency, enchants, stat distribution, and skill coefficients with the wiki analyzer's calculations."
  />
</svelte:head>
<Tooltip.Provider>
  <div class={["spec-analyzer", wide && "wide"]}>
    <ToolTitle>
      <div class="actions page-actions">
        <button aria-label="Saved builds" onclick={manage}>
          <FolderOpen size={16} /><span>Saved builds</span>
        </button>
        <button aria-label="Export" disabled={reportBusy} onclick={() => exportDialog.showModal()}>
          <Download size={16} /><span>
            {reportBusy ? "Exporting…" : "Export"}
            <ChevronDown size={15} />
          </span>
        </button>
      </div>
    </ToolTitle>
    <nav class="tabs" aria-label="Analyzer sections">
      {#each tabs as item, i (item.key)}
        <button
          class={{ optional: i >= 3 || (i === 2 && moreTabActive), active: activeTab === item.key }}
          aria-current={activeTab === item.key ? "page" : undefined}
          onclick={() => tab(item.key)}
        >
          {item.label}
        </button>
      {/each}
      <button class="overflow" aria-label="More analyzer sections" onclick={() => moreDialog.showModal()}>
        <Ellipsis size={20} />
      </button>
    </nav>
    {#if draftError}<p class="validation-error" role="alert">
        Draft could not be saved. {draftError}
      </p>{/if}
    {#if message}<div class="status-message" role="status">
        {message}<button class="icon" aria-label="Dismiss message" onclick={() => (message = "")}>
          <X size={16} />
        </button>
      </div>{/if}
    {#if activeTab === "compare"}
      {#if linkedSave}
        <div class="status-message">
          <span>Previewing <strong>{linkedSave.name}</strong> against your build.</span><button
            onclick={() => requestLoad(linked)}
          >
            Load build
          </button>
        </div>
      {/if}
      {#if draftReady}<BuildComparison
          onchoose={clearLink}
          {current}
          {saves}
          bind:left
          bind:right
          {manage}
          load={requestLoad}
        />{:else}<p role="status">Loading saved builds…</p>{/if}
    {:else}
      <div class="analysis-content">
        {#if activeTab !== "skills"}
          <section class="common-settings" aria-label="Build settings">
            <div class="section-heading">
              <div>
                <h2>Build settings <span class="sheen" aria-hidden="true"></span></h2>
              </div>
              <button onclick={() => (advanced = !advanced)} aria-expanded={advanced}>
                <Sliders size={16} />{advanced ? "Close settings" : "Advanced settings"}
              </button>
            </div>
            <div class="shared-fields">
              <div class="class-field">
                <div class="class-heading">
                  <label for="build-class">Class</label>
                  {#if hybrid}
                    <span class="attack-type">Hybrid</span>
                  {:else}
                    <label class="attack-type">
                      {stats.isPhysicalJob ? "Physical" : "Magical"}<ChevronDown size={13} />
                      <select
                        aria-label="Class damage type"
                        value={stats.isPhysicalJob ? "physical" : "magical"}
                        onchange={(e) =>
                          (workspace.stats.isPhysicalJob = e.currentTarget.value === "physical")}
                      >
                        <option value="physical">Physical</option>
                        <option value="magical">Magical</option>
                      </select>
                    </label>
                  {/if}
                </div>
                <select
                  id="build-class"
                  value={workspace.selectedJob}
                  onchange={(e) => changeJob(e.currentTarget.value)}
                >
                  {#each E.jobs as job (job)}<option value={job}>{label(job)}</option>{/each}
                </select>
              </div>
              <label>
                Dungeon <select bind:value={workspace.selectedDungeon}>
                  {#each E.dungeons as dungeon (dungeon.name)}<option value={dungeon.name}>
                      {label(dungeon.name)}
                    </option>{/each}
                </select>
              </label><label>
                Direct hit <select bind:value={workspace.selectedDirectHit}>
                  {#each directSkills as skill (skill.id)}<option value={skill.name}>
                      {skillLabel(skill)}
                    </option>{/each}{#if !directSkills.length}<option value="">
                      No direct skill
                    </option>{/if}
                </select>
              </label><NumberField
                label="Direct skill level"
                bind:value={workspace.directHitLevel}
                min={0}
                compact
              /><label>
                Placement skill<select bind:value={workspace.selectedPlacement}>
                  {#each placementSkills as skill (skill.id)}<option value={skill.name}>
                      {skillLabel(skill)}
                    </option>{/each}{#if !placementSkills.length}<option value="">
                      No placement skill
                    </option>{/if}
                </select>
              </label><NumberField
                label="Placement skill level"
                bind:value={workspace.placementLevel}
                min={0}
                compact
              />
            </div>
            <div class="coefficient-summary">
              <span>Direct coefficient <strong>{fmt(directCoef)}</strong></span><span>
                Placement weapon <strong>{fmt(placement.weaponAttrCoef, 2)}</strong>
              </span><span>Placement stat <strong>{fmt(placement.strMagMult, 2)}</strong></span><span>
                Placement boss estimate <strong>{fmt(placementPrediction)}</strong>
              </span>
            </div>
            {#if settings.useCustomDungeonStats || settings.useCustomDirectHitCoef || settings.useCustomPlacementCoefs}
              <p class="override">
                Using custom {[
                  settings.useCustomDungeonStats && "defenses",
                  settings.useCustomDirectHitCoef && "direct coefficient",
                  settings.useCustomPlacementCoefs && "placement coefficients",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            {/if}
            {#if advanced}<div class="advanced">
                <div class="advanced-grid">
                  <fieldset>
                    <legend>
                      <label>
                        <input type="checkbox" bind:checked={settings.useCustomDungeonStats} /> Custom monster
                        defenses
                      </label><Help
                        text="Replace the selected dungeon's defense, reduction, damage reduction percent, and critical resistance. All tabs use the same values."
                      />
                    </legend>
                    {#each defenseRows as [name, key] (key)}
                      {const divisor = $derived(key.endsWith("Elasticity") ? 10 : 1)}
                      <NumberField
                        label={name}
                        bind:value={
                          () => (settings[key] ?? 0) / divisor,
                          (v) => (settings[key] = v * divisor)
                        }
                        min={0}
                        max={key.endsWith("Guard") || key.endsWith("Elasticity") ? 100 : undefined}
                        compact
                      />
                    {/each}
                    <button onclick={fillDungeon}>Fill current dungeon values</button>
                  </fieldset>
                  <fieldset>
                    <legend>Damage calculation</legend><label class="stack-label">
                      Damage mode<select bind:value={settings.damageMode}>
                        <option value="average">Average damage</option><option value="maximum">
                          Maximum damage
                        </option>
                      </select>
                    </label><NumberField
                      label="Back attack rate %"
                      bind:value={settings.backAttackRate}
                      min={0}
                      max={100}
                    /><label class="stack-label">
                      Efficiency comparison basis<select bind:value={settings.referenceStat}>
                        <option value="crit">Critical damage 1%</option><option value="minimum">
                          Minimum damage 1%
                        </option><option value="maximum">Maximum damage 1%</option><option value="minmax">
                          Minimum / Maximum damage 1%
                        </option>
                      </select>
                    </label>
                    <p class="fine">
                      Back attack rate is used for expected damage. Maximum mode uses the upper damage
                      range.
                    </p>
                    <label class="check">
                      <input type="checkbox" bind:checked={settings.useCustomDirectHitCoef} /> Custom direct
                      coefficient
                    </label><NumberField
                      label="Direct coefficient"
                      bind:value={settings.customDirectHitCoef}
                      min={0}
                    /><label class="check">
                      <input type="checkbox" bind:checked={settings.useCustomPlacementCoefs} /> Custom placement
                      coefficients
                    </label><NumberField
                      label="Weapon / Element"
                      bind:value={settings.customPlacementWeaponAttrCoef}
                      min={0}
                    /><NumberField
                      label="Strength / Magic multiplier"
                      bind:value={settings.customPlacementStrMagMult}
                      min={0}
                    /><NumberField
                      label="Total multiplier"
                      bind:value={settings.customPlacementTotalMult}
                      min={0}
                    />
                  </fieldset>
                </div>
                <div class="measurement">
                  <h3>Placement measurement calibration</h3>
                  <NumberField label="Measured boss damage" bind:value={measuredDamage} />
                  <p>
                    Measured / predicted <strong>
                      {measuredDamage && placementPrediction
                        ? fmt(E.inferPlacementRatio(measuredDamage, placementPrediction), 4)
                        : "—"}
                    </strong>
                  </p>
                </div>
              </div>{/if}
          </section>
        {/if}
        {#if activeTab === "basic"}
          <section>
            <div class="section-heading">
              <div>
                <h2>Character stats</h2>
                <p>Copy your status window values after applying buffs.</p>
              </div>
              <div class="actions">
                <button class="soft-button" onclick={() => (importOpen = !importOpen)}>
                  <Upload size={15} />Import stats
                </button><button
                  onclick={() =>
                    propose(
                      "Replace your current draft with the wiki example?",
                      "Load example",
                      loadExample,
                    )}
                >
                  Load example
                </button><button
                  onclick={() =>
                    propose(
                      "Clear the stats and summon in your current draft?",
                      "Reset stats",
                      resetStats,
                    )}
                >
                  Reset stats
                </button>
              </div>
            </div>
            {#if importOpen}<section class="import-section">
                <div class="section-heading">
                  <h3>Import collected stats or specification</h3>
                  <button onclick={() => (importOpen = false)}>Close</button>
                </div>
                <p>
                  Paste a collected character JSON payload or a specification exported by this analyzer.
                </p>
                <textarea
                  aria-label="Import JSON"
                  bind:value={importText}
                  rows="6"
                  placeholder="Paste JSON here"></textarea>
                <div class="actions">
                  <button class="primary-button" onclick={applyImport}>Apply imported stats</button><label
                    class="button"
                  >
                    Choose JSON file<input
                      class="file-input"
                      type="file"
                      accept="application/json,.json"
                      onchange={importFile}
                    />
                  </label>
                </div>
              </section>{/if}
            <StatPanels bind:stats={workspace.stats} {current} />
            <div class="support-settings">
              <h3>
                Analysis support settings <Help
                  text="Summon bonuses are applied before calculating final stats. Indicator coefficients affect the combat power display."
                />
              </h3>
              <div class="support-grid">
                {#if hybrid}
                  <label class="check">
                    <input type="checkbox" bind:checked={workspace.stats.isPhysicalJob} /> Physical base
                  </label>
                {/if}
                <label class="stack-label">
                  Summon bonus<select bind:value={workspace.selectedSummon}>
                    {#each E.specSummons as summon (summon.name)}<option value={summon.name}>
                        {label(summon.name)}
                      </option>{/each}
                  </select>
                </label><NumberField
                  label="Placement core level"
                  bind:value={workspace.stats.placementCoreLevel}
                  min={0}
                /><NumberField
                  label="Indicator skill coefficient"
                  bind:value={workspace.directHitIndicatorCoef}
                  min={0}
                /><NumberField
                  label="Summon stat reflection %"
                  bind:value={workspace.summonIndicatorReflection}
                  min={0}
                />
              </div>
              <h4>
                HP calculation base <Help
                  text="Enter current stamina and HP, then the values with 10% less all stats. These are used to estimate HP changes in the enchant comparison."
                />
              </h4>
              <div class="support-grid hp">
                {#each [["Stamina", "stamina"], ["Stamina (−10%)", "staminaMinus10"], ["Maximum HP", "maxHp"], ["Maximum HP (−10%)", "maxHpMinus10"]] as row (row[1])}<NumberField
                    label={row[0]}
                    bind:value={workspace.hpBase[row[1] as keyof E.HpBase]}
                  />{/each}
              </div>
            </div>
            <div class="section-heading">
              <h3>
                Base stat conversion summary <Help
                  text="Equivalent stat changes are calculated from your current stats. Marginal values vary with minimum, maximum, critical, and domination stats."
                />
              </h3>
              <label class="check"><input type="checkbox" bind:checked={bossSummary} /> Boss basis</label>
            </div>
            <div class="summary-grid">
              <div class="table-scroll">
                <table>
                  <tbody>
                    {#each conversionRows as row (row[0])}<tr>
                        <td>{row[0]}</td><td class="numeric">{fmt(row[1], 2)}</td>
                      </tr>{/each}
                  </tbody>
                </table>
              </div>
              <div class="contribution-panels">
                {@render contributionPanel(
                  "Conditional stat damage contribution",
                  conditionalContribution,
                  "Additive stat efficiency is shown in Damage efficiency.",
                  "orange",
                )}{@render contributionPanel(
                  "Base stat damage contribution",
                  basicContribution,
                  "Relative contribution of the basic damage components.",
                  "blue",
                )}
              </div>
            </div>
          </section>
        {:else if activeTab === "efficiency"}
          <section>
            <h2>
              Damage efficiency <Help
                text="The amount of another stat that provides the same damage increase as your selected reference stat. Theory excludes dungeon defenses."
              />
            </h2>
            <div class="split-note">
              <span>
                Equivalent values use <strong>{referenceLabel()} 1%</strong> as the reference. The last column
                shows the reverse conversion for 1% of each stat.
              </span>
            </div>
            <p class="subnote">
              Damage reduction breakthrough · Normal {fmt(breakthrough("normal"), 2)}% · Boss {fmt(
                breakthrough("boss"),
                2,
              )}% <Help
                text="Damage after dungeon reduction divided by damage without the reduction, at the same dungeon defense."
              />
            </p>
            <div class="efficiency-grid">
              {#each efficiencyGroups as group (group.kind)}<div>
                  {#each group.rows as row (row.scenario)}<article class="data-card">
                      <h3>
                        {group.kind === "direct" ? "Direct hit" : "Placement"} · {row.scenario ===
                        "theory"
                          ? "Theoretical normal"
                          : `${label(dungeon.name)} · ${row.scenario === "boss" ? "Boss" : "Normal"}`}
                      </h3>
                      <p>
                        Stat efficiency {fmt(computed.strMagEfficiency, 2)}% · {row.scenario === "boss"
                          ? "Boss"
                          : "Normal"} domination {fmt(
                          row.scenario === "boss" ? computed.bossDomination : computed.normalDomination,
                          2,
                        )}
                      </p>
                      <table class="efficiency-table">
                        <thead><tr><th>Stat</th><th>Equivalent</th><th>Reverse</th></tr></thead>
                        <tbody>
                          {#each [["Strength / Magic", "critToStrMag", "strMagToCrit"], ["Weapon / Element", "critToWeaponAttr", "weaponAttrToCrit"], ["Fixed damage", "critToFixedDmg", "fixedDmgToCrit"], ["Extra damage", "critToExtraDmg", "extraDmgToCrit"]] as field (field[1])}<tr>
                              <td>{field[0]}</td><td class="numeric">
                                {fmt(efficiencyValue(row.values, field[1], row.scenario), 2)}
                              </td><td class="numeric">
                                {fmt(efficiencyValue(row.values, field[2], row.scenario, true), 2)}
                              </td>
                            </tr>{/each}
                        </tbody>
                      </table>
                    </article>{/each}
                </div>{/each}
            </div>
          </section>
        {:else if activeTab === "enchant"}
          <section>
            <div class="section-heading">
              <h2>
                Enchant option comparison <Help
                  text="Enter the options currently equipped and their replacements. Current options are subtracted from the base stats before the new options are applied."
                />
              </h2>
              <button
                onclick={() => {
                  workspace.oldEnchant = { ...E.DEFAULT_ENCHANT_OPTION };
                  workspace.newEnchant = { ...E.DEFAULT_ENCHANT_OPTION };
                }}
              >
                Reset comparison
              </button>
            </div>

            <div class="two-columns">
              {#each [enchantRows.slice(0, 11), enchantRows.slice(11)] as rows, i (i)}
                <article class="data-card">
                  <div class="enchant-line heading">
                    <strong>Option</strong><span>Current</span><span>New</span>
                  </div>
                  {#each rows as row (row[1])}
                    <div class="enchant-line">
                      <span>{row[0]}</span>
                      {#each ["oldEnchant", "newEnchant"] as key (key)}
                        {const option = $derived(workspace[key as "oldEnchant" | "newEnchant"])}
                        <input
                          type="number"
                          step="any"
                          placeholder="0"
                          aria-label={(key === "oldEnchant" ? "Current " : "New ") + row[0]}
                          value={option[row[1]] || ""}
                          oninput={(e) => (option[row[1]] = Number(e.currentTarget.value) || 0)}
                        />
                      {/each}
                    </div>
                  {/each}
                </article>
              {/each}
            </div>
            {#if comparison.error}<p class="validation-error" role="alert">
                {comparison.error}
              </p>{:else}<h3 class="table-title">Combat power indicator changes</h3>
              {@render comparisonTable(
                [
                  ["Combat power", indicators.combatPower, adjustedIndicators.combatPower],
                  ["Direct hit", indicators.direct.value, adjustedIndicators.direct.value],
                  ["Summon hit", indicators.summon.value, adjustedIndicators.summon.value],
                ],
                0,
              )}
              <EnchantDetails
                {computed}
                {adjusted}
                {directCoef}
                {placement}
                {dungeon}
                {adjustedCoefs}
                {settings}
                part="gains"
              />
              <h3 class="table-title">Stat changes</h3>
              {@render comparisonTable(
                statRows.map(
                  ([name, key]) => [name, computed[key], adjusted[key]] as [string, number, number],
                ),
                2,
              )}
              <h3 class="table-title">Expected damage changes</h3>
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr><th>Scenario</th><th>Before</th><th>After</th><th>Change</th></tr>
                  </thead><tbody>
                    {#each damageComparisons as row (row.label)}<tr>
                        <td>{row.label}</td><td class="numeric">{compact(row.before)}</td><td
                          class="numeric"
                        >
                          {compact(row.after)}
                        </td><td class={["numeric", row.after >= row.before ? "positive" : "negative"]}>
                          {percent(ratio(row.before, row.after))}
                        </td>
                      </tr>{/each}
                  </tbody>
                </table>
              </div>
              <EnchantDetails
                {computed}
                {adjusted}
                {directCoef}
                {placement}
                {dungeon}
                {adjustedCoefs}
                {settings}
                part="details"
              />
              <h3 class="table-title">Stat conversion comparison (boss basis)</h3>
              <div class="table-scroll">
                <table>
                  <thead><tr><th>Stat</th><th>Before</th><th>After</th></tr></thead><tbody>
                    {#each conversionRows as row, i (row[0])}<tr>
                        <td>{row[0]}</td><td class="numeric">{fmt(row[1], 2)}</td><td class="numeric">
                          {fmt(changedConversion[i][1], 2)}
                        </td>
                      </tr>{/each}
                  </tbody>
                </table>
              </div>
              {#if hpComparison}<h3 class="table-title">HP change estimate</h3>
                <p>
                  Expected HP <strong>{fmt(hpComparison.expectedHp)}</strong>
                  <span class={hpComparison.hpChangeRate >= 0 ? "positive" : "negative"}>
                    {percent(hpComparison.hpChangeRate)}
                  </span>
                </p>{/if}{/if}
          </section>
        {:else if activeTab === "setting"}
          <section>
            <div class="section-heading">
              <h2>
                Stat allocation <Help
                  text="Compares five allocations of the same stat budget. Budget = Strength / Magic ÷ 100 + Weapon / Element."
                />
              </h2>
              <label class="check">
                <input
                  type="checkbox"
                  checked={settings.damageMode === "average"}
                  onchange={(e) =>
                    (settings.damageMode = e.currentTarget.checked ? "average" : "maximum")}
                /> Average damage basis
              </label>
            </div>
            <div class="setting-intro">
              <p>
                Stat budget: <strong>{fmt(settingComparison.budget, 2)}</strong>
              </p>
              <p>
                Direct skill: {label(workspace.selectedDirectHit)} (coefficient {fmt(directCoef)})
              </p>
              <p>
                Placement skill: {label(workspace.selectedPlacement)} (weapon {fmt(
                  placement.weaponAttrCoef,
                  2,
                )} / stat multiplier {fmt(placement.strMagMult * 100, 2)}%)
              </p>
              <p>Dungeon · {label(dungeon.name)}</p>
            </div>
            <article class="data-card">
              <h3>Current stat distribution</h3>
              <div class="distribution">
                <div
                  class="marker"
                  style:left={`${Math.max(5, Math.min(95, ((currentRatio - 30) / 35) * 100))}%`}
                >
                  {fmt(currentRatio, 1)}%<span>▼</span>
                </div>
                <div class="distribution-line"></div>
                <div class="distribution-labels">
                  {#each settingLabels.slice(1) as name (name)}<span>{name}</span>{/each}
                </div>
              </div>
              <div class="distribution-summary">
                <strong>Current</strong><span>Strength / Magic {fmt(computed.strMag)}</span><span>
                  Weapon / Element {fmt(computed.weaponAttr)}
                </span><span>Ratio {fmt(currentRatio, 1)}%</span>
              </div>
            </article>
            <h3 class="table-title">Stat allocation comparison</h3>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Stat</th>{#each settingLabels as name (name)}<th>{name}</th>{/each}
                  </tr>
                </thead><tbody>
                  {#each ([["Strength / Magic", "strMag"], ["Weapon / Element", "weaponAttr"]] as const) as row (row[1])}<tr>
                      <td>{row[0]}</td>{#each settingKeys as key (key)}<td
                          class={["numeric", key === "current" && "current-cell"]}
                        >
                          {fmt(settingComparison[key].dist[row[1]])}
                        </td>{/each}
                    </tr>{/each}
                </tbody>
              </table>
            </div>
            <h3 class="table-title">
              {settings.damageMode === "average" ? "Average" : "Maximum"} damage compared with current stats
            </h3>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Scenario</th>{#each settingLabels as name (name)}<th>{name}</th>{/each}
                  </tr>
                </thead><tbody>
                  {#each damageRows as row (row[1])}<tr>
                      <td>{row[0]}</td>{#each settingKeys as key (key)}<td
                          class={["numeric", key === "current" && "current-cell"]}
                        >
                          {compact(
                            settingComparison[key].damage[row[1]] * 1e8,
                          )}{#if key !== "current"}<small
                              class={settingComparison[key].damage[row[1]] >=
                              settingComparison.current.damage[row[1]]
                                ? "positive"
                                : "negative"}
                            >
                              {percent(
                                ratio(
                                  settingComparison.current.damage[row[1]],
                                  settingComparison[key].damage[row[1]],
                                ),
                              )}
                            </small>{/if}
                        </td>{/each}
                    </tr>{/each}
                </tbody>
              </table>
            </div>
          </section>
        {:else if activeTab === "skills"}
          <section>
            <h2>Skill coefficients</h2>
            <p>
              Values marked “Needs review” retain the wiki's recorded coefficients. Placement total
              multipliers remain subject to review.
            </p>
            <div class="filters">
              <label class="skill-class">
                Select class<select bind:value={skillJob}>
                  {#each E.jobs as job (job)}<option value={job}>{label(job)}</option>{/each}
                </select>
              </label>
              <label class="skill-class">
                Find a skill<input
                  type="search"
                  bind:value={skillQuery}
                  placeholder="English or Korean name"
                />
              </label>
            </div>
            <h3 class="table-title">
              Direct hit skills <Help
                text="Coefficient = base coefficient + skill level × growth per level."
              />
            </h3>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Skill</th><th>Base coefficient</th><th>Growth / level</th><th>Verification</th>
                  </tr>
                </thead><tbody>
                  {#each E.directHitSkills.filter(matchSkill) as skill (skill.id)}<tr>
                      <td>{skillLabel(skill)}</td><td class="numeric">{fmt(skill.baseCoef)}</td><td
                        class="numeric"
                      >
                        {fmt(skill.levelIncrease)}
                      </td><td>{skill.coefficientSource === "effect" ? "Verified" : "Needs review"}</td>
                    </tr>{:else}<tr>
                      <td colspan="4">
                        {"No direct hit skills " +
                          (skillQuery.trim() ? "match your search." : "recorded for this class.")}
                      </td>
                    </tr>{/each}
                </tbody>
              </table>
            </div>
            <h3 class="table-title">
              Summon / Placement skills <Help
                text="Core level, skill level, and summon scaling are applied by the shared calculation settings."
              />
            </h3>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Skill</th><th>Weapon coef.</th><th>Base stat mult.</th><th>Stat / level</th><th>
                      Base total
                    </th><th>Total / level</th><th>Verification</th>
                  </tr>
                </thead><tbody>
                  {#each E.placementSkills.filter(matchSkill) as skill (skill.id)}<tr>
                      <td>{skillLabel(skill)}</td><td class="numeric">
                        {fmt(skill.weaponAttrCoef, 2)}
                      </td><td class="numeric">{fmt(skill.baseStrMagMult, 2)}</td><td class="numeric">
                        {fmt(skill.levelStrMagMult, 2)}
                      </td><td class="numeric">{fmt(skill.baseTotalMult, 2)}</td><td class="numeric">
                        {fmt(skill.levelTotalMult, 2)}
                      </td><td>
                        {skill.coefficientSource === "hybrid" ? "Partially verified" : "Needs review"}
                      </td>
                    </tr>{:else}<tr>
                      <td colspan="7">
                        {"No placement skills " +
                          (skillQuery.trim() ? "match your search." : "recorded for this class.")}
                      </td>
                    </tr>{/each}
                </tbody>
              </table>
            </div>
          </section>
        {:else if activeTab === "actual"}
          <section>
            <div class="section-heading">
              <div>
                <h2>Actual damage calculation</h2>
                <p>
                  Inputs are shared with calculation tabs and saved specifications. Results show the
                  possible random damage range.
                </p>
              </div>
              <button onclick={() => (showFormula = !showFormula)} aria-expanded={showFormula}>
                Reference formulas
              </button>
            </div>
            {#if showFormula}<div class="formula-note">
                <p>
                  Direct hit combines Strength / Magic, weapon damage, the selected skill coefficient, and
                  fixed damage. Summon hit applies its stat multiplier and attack coefficient.
                </p>
                <p>
                  Defense after penetration, flat damage reduction, monster domination, minimum / maximum
                  damage, critical resistance, and final damage options are then applied in the wiki's
                  order.
                </p>
                <a href="https://latale.wiki/tools/spec-analyzer" target="_blank" rel="noreferrer">
                  View primary reference ↗
                </a>
              </div>{/if}
            <div class="actual-controls">
              <label>
                Attack type<select
                  value={hybrid ? actualSide : stats.isPhysicalJob ? "physical" : "magical"}
                  onchange={(e) => {
                    if (hybrid) actualSide = e.currentTarget.value as E.CombatSide;
                    else workspace.stats.isPhysicalJob = e.currentTarget.value === "physical";
                  }}
                >
                  <option value="physical">Physical</option><option value="magical">Magical</option>
                </select>
              </label><label>
                Target<select
                  value={actualBoss ? "boss" : "normal"}
                  onchange={(e) => (actualBoss = e.currentTarget.value === "boss")}
                >
                  <option value="normal">Normal monster</option><option value="boss">Boss monster</option>
                </select>
              </label>{#each [["Back attack", "backAttack"], ["Close range", "melee"], ["Status effect", "status"]] as row (row[1])}<label
                  class="check"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(actualInput[row[1] as keyof E.ReferenceInput])}
                    onchange={(e) => setReference(row[1], e.currentTarget.checked)}
                  />{row[0]}
                </label>{/each}
            </div>
            <div class="actual-grid">
              {#each [actualGroups.slice(0, 2), actualGroups.slice(2)] as groups, i (i)}
                <div class="actual-column">
                  {#each groups as group (group.title)}<fieldset>
                      <legend>
                        {group.title}
                      </legend>{#each group.fields.filter((row) => row[1] !== "weaponMin" || (hybrid ? actualSide === "physical" : stats.isPhysicalJob)) as row (row[1])}<NumberField
                          label={row[0]}
                          bind:value={
                            () =>
                              (Number(actualInput[row[1] as keyof E.ReferenceInput]) || 0) /
                              (row[1] === "elasticity" ? 10 : 1),
                            (v) => updateActual(row[1], v)
                          }
                          min={row[1] === "summonCoef" ? -100 : 0}
                          max={["penetration", "guard", "elasticity"].includes(row[1]) ? 100 : undefined}
                          compact
                        />{/each}
                    </fieldset>{/each}
                </div>
              {/each}
            </div>
            <div class="damage-ranges">
              {#each rangeRows as row (row[1])}<article class="data-card">
                  <h3>{row[0]}</h3>
                  <strong>{fmt(actualDamage[row[1]].min)} ~ {fmt(actualDamage[row[1]].max)}</strong>
                  <p>
                    Average ≈ {fmt(
                      E.estimateReferenceAverage(
                        actualInput,
                        row[1].startsWith("summon"),
                        row[1].endsWith("Crit"),
                      ) ?? (actualDamage[row[1]].min + actualDamage[row[1]].max) / 2,
                    )}
                  </p>
                </article>{/each}
            </div>
          </section>
        {/if}
      </div>
    {/if}
    <dialog bind:this={saveDialog} aria-labelledby="saves-heading">
      <div class="section-heading">
        <h2 id="saves-heading">Saved builds <small>{saves.length} / 10</small></h2>
        <button class="icon" aria-label="Close saved builds" onclick={() => saveDialog.close()}>
          <X size={20} />
        </button>
      </div>
      {#if pending}
        {const name = $derived(saves.find((s) => s.id === pending?.id)?.name)}
        <h3>{pending.action === "load" ? "Load" : "Delete"} “{name}”?</h3>
        <p>
          {pending.action === "load"
            ? "This replaces your current draft. Save it first to keep your changes."
            : "This permanently removes the saved build from this device."}
        </p>
        <div class="actions">
          <button onclick={() => (pending = undefined)}>Cancel</button>
          <button class="primary-button" onclick={confirmAction}>
            {pending.action === "load" ? "Replace my draft" : "Delete build"}
          </button>
        </div>
      {:else}
        <p>Builds stay on this device. Export a JSON file to keep a portable copy.</p>
        <form
          class="save-form"
          onsubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input aria-label="Build name" maxlength="100" placeholder="Build name" bind:value={saveName} />
          <button class="primary-button" type="submit">Save my build</button>
        </form>
        {#if saveError}<p role="alert" class="validation-error">{saveError}</p>
        {:else if message}<p role="status">{message}</p>{/if}
        {#each saves as saved (saved.id)}
          <article class="saved-row">
            <div>
              <h3>{saved.name}</h3>
              <p>
                {label(saved.data.selectedJob || defaults.selectedJob)} · {label(
                  saved.data.selectedDungeon || defaults.selectedDungeon,
                )} · {new Date(saved.createdAt).toLocaleString()}
              </p>
            </div>
            <div class="actions">
              <button onclick={() => compareWith(saved.id)}>Compare</button>
              <button onclick={() => (pending = { id: saved.id, action: "load" })}>Load</button>
              <button onclick={() => exportJson(saved)}>JSON</button>
              <button class="negative" onclick={() => (pending = { id: saved.id, action: "delete" })}>
                Delete
              </button>
            </div>
          </article>
        {:else}<p>You haven’t saved a build yet.</p>{/each}
        <div class="actions">
          <label class="button">
            <Upload size={15} />Import JSON<input
              class="file-input"
              type="file"
              accept="application/json,.json"
              onchange={importFile}
            />
          </label>
          <button onclick={() => saveDialog.close()}>Done</button>
        </div>
      {/if}
    </dialog>
    <dialog bind:this={changeDialog} class="small" aria-labelledby="change-heading">
      <h2 id="change-heading">{proposed?.question}</h2>
      <p>Your saved builds will stay on this device.</p>
      <div class="actions">
        <button onclick={() => changeDialog.close()}>Cancel</button>
        <button
          class="primary-button"
          onclick={() => {
            changeDialog.close();
            proposed?.apply();
          }}
        >
          {proposed?.action}
        </button>
      </div>
    </dialog>
    <dialog bind:this={exportDialog} class="small" aria-labelledby="export-heading">
      <div class="section-heading">
        <h2 id="export-heading">Export my build</h2>
        <button class="icon" aria-label="Close export" onclick={() => exportDialog.close()}>
          <X size={20} />
        </button>
      </div>
      <p>{label(workspace.selectedJob)} · {label(dungeon.name)} · {fmt(current.power)} combat power</p>
      <button onclick={() => exportJson()}>Export JSON</button>
      <button disabled={Boolean(comparison.error)} onclick={() => report("png")}>
        Save report as PNG
      </button>
      <button disabled={Boolean(comparison.error)} onclick={() => report("pdf")}>
        Save report as PDF
      </button>
      <button
        disabled={Boolean(comparison.error)}
        onclick={() => {
          exportDialog.close();
          window.print();
        }}
      >
        Print report
      </button>
      {#if comparison.error}<p class="validation-error">
          Check your enchant options before exporting a report.
        </p>{/if}
    </dialog>
    <dialog bind:this={moreDialog} class="small" aria-labelledby="more-heading">
      <div class="section-heading">
        <h2 id="more-heading">Spec Analyzer</h2>
        <button class="icon" aria-label="Close sections" onclick={() => moreDialog.close()}>
          <X size={20} />
        </button>
      </div>
      {#each tabs as item (item.key)}
        <button
          class={{ active: activeTab === item.key }}
          onclick={() => {
            tab(item.key);
            moreDialog.close();
          }}
        >
          {item.label}
        </button>
      {/each}
    </dialog>
    <footer class="sources">
      <button aria-pressed={wide} onclick={() => (wide = !wide)}>
        {wide ? "Standard view" : "Wide view"}
      </button>
      <a href="https://latale.wiki/tools/spec-analyzer" target="_blank" rel="noreferrer">
        LaTale Wiki analyzer
      </a>
      ·
      <a
        href="https://docs.google.com/spreadsheets/d/1ytrf0W-j_FUBsj071Fbuhz6Tx7Qv2EdsoZEmxyvlwaM"
        target="_blank"
        rel="noreferrer"
      >
        English workbook
      </a>
      ·
      <a
        href="https://docs.google.com/spreadsheets/d/19LMNB8_6JddY-srP4BB2Grxc52KodG75oebjMtK-taM"
        target="_blank"
        rel="noreferrer"
      >
        Korean workbook
      </a>
    </footer>
    <div class="report-wrap" aria-hidden="true">
      <div class="report-content analysis-content" bind:this={reportElement}>
        <h1>Specification Analyzer Report</h1>
        <p>
          {label(workspace.selectedJob)} · {label(dungeon.name)} · {settings.damageMode}
          damage
        </p>
        <p>
          Direct: {label(workspace.selectedDirectHit)} Lv. {workspace.directHitLevel}
          · coefficient {fmt(directCoef)} | Placement: {label(workspace.selectedPlacement)} Lv. {workspace.placementLevel}
        </p>
        <h2>Current stats and enchant comparison</h2>
        {@render comparisonTable(
          statRows.map(([name, key]) => [name, computed[key], adjusted[key]] as [string, number, number]),
          2,
        )}
        <h2>Base stat conversion summary</h2>
        <table>
          <tbody>
            {#each conversionRows as row (row[0])}<tr>
                <td>{row[0]}</td><td class="numeric">{fmt(row[1], 2)}</td>
              </tr>{/each}
          </tbody>
        </table>
        <div class="two-columns">
          {@render contributionPanel(
            "Conditional stat contribution",
            conditionalContribution,
            "",
            "orange",
          )}{@render contributionPanel("Base stat contribution", basicContribution, "", "blue")}
        </div>
        <h2>Damage efficiency</h2>
        <p>
          Damage reduction bypass: normal {fmt(breakthrough("normal"), 2)}% · boss {fmt(
            breakthrough("boss"),
            2,
          )}%
        </p>
        <div class="two-columns">
          {#each efficiencyGroups as group (group.kind)}<div>
              {#each group.rows as row (row.scenario)}<h3>
                  {group.kind === "direct" ? "Direct hit" : "Placement"} · {row.scenario === "theory"
                    ? "Theoretical normal"
                    : row.scenario === "normal"
                      ? "Dungeon normal"
                      : "Dungeon boss"}
                </h3>
                <table>
                  <thead>
                    <tr><th>Critical 1% equivalent</th><th>Value</th><th>Reverse</th></tr>
                  </thead><tbody>
                    {#each [["Strength / Magic", "critToStrMag", "strMagToCrit"], ["Weapon / Element", "critToWeaponAttr", "weaponAttrToCrit"], ["Fixed damage", "critToFixedDmg", "fixedDmgToCrit"], ["Extra damage", "critToExtraDmg", "extraDmgToCrit"]] as field (field[1])}<tr>
                        <td>{field[0]}</td><td class="numeric">
                          {fmt(row.values[field[1] as keyof E.EfficiencyResult], 2)}
                        </td><td class="numeric">
                          {fmt(row.values[field[2] as keyof E.EfficiencyResult], 2)}
                        </td>
                      </tr>{/each}
                  </tbody>
                </table>{/each}
            </div>{/each}
        </div>
        <h2>Expected damage</h2>
        <table>
          <thead><tr><th>Scenario</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>
            {#each damageComparisons as row (row.label)}<tr>
                <td>{row.label}</td><td class="numeric">{fmt(row.before)}</td><td class="numeric">
                  {fmt(row.after)}
                </td><td class="numeric">{percent(ratio(row.before, row.after))}</td>
              </tr>{/each}
          </tbody>
        </table>
        <h2>Stat distribution</h2>
        <table>
          <thead>
            <tr>
              <th>Scenario</th>{#each settingLabels as name (name)}<th>{name}</th>{/each}
            </tr>
          </thead><tbody>
            {#each damageRows as row (row[1])}<tr>
                <td>{row[0]}</td>{#each settingKeys as key (key)}<td class="numeric">
                    {compact(settingComparison[key].damage[row[1]] * 1e8)}
                  </td>{/each}
              </tr>{/each}
          </tbody>
        </table>
        <p class="fine">
          Calculated using the public LaTale Wiki analyzer formulas. Estimates depend on supplied stats
          and reference data.
        </p>
      </div>
    </div>
  </div>
</Tooltip.Provider>

{#snippet contributionPanel(
  title: string,
  items: { name: string; value: number }[],
  note: string,
  color: string,
)}<article class="data-card">
    <h3>{title}</h3>
    <div class="contributions">
      {#each items as item (item.name)}<div>
          <div class="bar-label">
            <span>{item.name}</span><strong>{fmt(item.value)}%</strong>
          </div>
          <div class="bar-track">
            <div class={["bar-fill", color]} style:width={`${item.value}%`}></div>
          </div>
        </div>{/each}
      <p class="fine">{note}</p>
    </div>
  </article>{/snippet}
{#snippet comparisonTable(rows: [string, number, number][], decimals: number)}<div class="table-scroll">
    <table>
      <thead><tr><th>Stat</th><th>Before</th><th>After</th><th>Difference</th></tr></thead><tbody>
        {#each rows as row (row[0])}<tr>
            <td>{row[0]}</td><td class="numeric">{fmt(row[1], decimals)}</td><td class="numeric">
              {fmt(row[2], decimals)}
            </td><td
              class={["numeric", row[2] > row[1] ? "positive" : row[2] < row[1] ? "negative" : ""]}
            >
              {fmt(row[2] - row[1], decimals)}
            </td>
          </tr>{/each}
      </tbody>
    </table>
  </div>{/snippet}

<style>
  .spec-analyzer {
    container-type: inline-size;
    max-width: 1280px;
    margin-inline: auto;
    font-size: 15px;
    color: var(--ink);
  }
  .spec-analyzer.wide {
    max-width: none;
  }
  button,
  .button {
    font-weight: 570;
    font-size: 14px;
    letter-spacing: -0.012em;
    transition:
      background 0.15s,
      color 0.15s,
      border-color 0.15s;
  }
  button:not(.tabs button, .icon),
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 37px;
    color: var(--ink);
    border-radius: 9px;
    background: var(--ui);
    border: 1px solid var(--control);
    padding: 6px 13px;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }
  button:not(.tabs button):hover,
  .button:hover {
    background: var(--hover);
    border-color: var(--lit);
  }
  button.primary-button:not(:disabled) {
    background: var(--button);
    color: var(--on-button);
    border-color: transparent;
  }
  button.primary-button:hover {
    filter: brightness(1.08);
  }
  button.soft-button:not(:disabled),
  button.active:not(.tabs button) {
    color: var(--lit);
    background: var(--tint);
  }
  .actions,
  .section-heading,
  .actual-controls,
  .measurement,
  .status-message,
  .save-form,
  .saved-row,
  .sources,
  .split-note,
  .distribution-summary,
  .check,
  legend label,
  .page-actions span {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .actions {
    gap: 8px;
  }
  .page-actions {
    gap: 10px;
  }
  .page-actions span {
    gap: 8px;
  }
  button.icon {
    display: grid;
    place-items: center;
    height: 34px;
    width: 34px;
    flex: none;
    border-radius: 8px;
    color: var(--soft);
  }
  p,
  .fine,
  small {
    color: var(--soft);
  }
  p {
    font-size: 14px;
    line-height: 1.5;
    margin-top: 5px;
  }
  h2,
  h3,
  h4 {
    color: var(--ink);
  }
  h2 {
    font-size: 22px;
  }
  h3 {
    font-size: 19px;
  }
  h4 {
    margin: 19px 0 6px;
    font-size: 17px;
  }
  h2 .sheen {
    margin-left: 5px;
    vertical-align: middle;
  }
  .tabs {
    display: flex;
    gap: clamp(16px, 2.6cqw, 30px);
    border-bottom: 1px solid var(--panel-stroke);
    margin-bottom: 20px;
  }
  .tabs button {
    font-size: 15px;
    color: var(--soft);
    font-weight: 530;
    border-bottom: 2px solid transparent;
    padding: 5px 0 14px;
    white-space: nowrap;
  }
  .tabs button.active {
    color: var(--lit);
    border-color: currentColor;
    font-weight: 680;
  }
  .tabs button:not(.active):hover {
    color: var(--ink);
  }
  .tabs .overflow {
    display: none;
    margin-left: auto;
  }
  .status-message {
    margin-bottom: 14px;
    border-radius: 11px;
    padding: 9px 15px;
    font-size: 14px;
    background: var(--tint);
    color: var(--lit);
    justify-content: space-between;
    overflow-wrap: anywhere;
  }
  .section-heading {
    justify-content: space-between;
    margin-bottom: 15px;
  }
  .common-settings,
  .import-section,
  .data-card,
  .support-settings,
  .formula-note,
  .setting-intro,
  fieldset {
    background: var(--ui);
    border: 1px solid var(--panel-stroke);
    border-radius: 17px;
    padding: 21px;
  }
  .common-settings,
  .support-settings,
  .import-section,
  .formula-note,
  .setting-intro {
    margin-bottom: 23px;
  }
  .common-settings {
    padding-top: 16px;
    padding-bottom: 15px;
  }
  .common-settings .section-heading {
    margin-bottom: 10px;
  }
  .common-settings h2 {
    font-size: 19px;
  }
  .shared-fields,
  .support-grid,
  .advanced-grid,
  .actual-grid,
  .efficiency-grid,
  .summary-grid,
  .two-columns,
  .damage-ranges,
  .setting-intro,
  .contribution-panels,
  .efficiency-grid > div {
    display: grid;
    gap: 18px;
  }
  .shared-fields {
    grid-template-columns: 1.05fr 1.25fr 1.15fr 1.15fr;
    gap: 12px;
  }
  .shared-fields > label,
  .class-field,
  .stack-label,
  .actual-controls label:not(.check),
  .skill-class {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    font-size: 14px;
    color: var(--soft);
  }
  .class-heading,
  .attack-type {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .class-heading {
    justify-content: space-between;
  }
  .attack-type {
    position: relative;
    color: var(--lit);
    font-weight: 630;
    gap: 3px;
  }
  .attack-type:focus-within {
    outline: 2px solid var(--lit);
    outline-offset: 3px;
    border-radius: 3px;
  }
  .attack-type select {
    position: absolute;
    inset: 0;
    opacity: 0;
    height: 100%;
    padding: 0;
  }
  .shared-fields :global(.spec-number) {
    grid-template-columns: minmax(0, 1fr) 62px;
    font-size: 14px;
  }
  .shared-fields :global(.spec-number:nth-child(4)) {
    grid-column: 3;
    grid-row: 2;
  }
  .shared-fields :global(.spec-number:nth-child(6)) {
    grid-column: 4;
    grid-row: 2;
  }
  .spec-analyzer :global(input[type="number"]),
  select,
  .save-form input,
  .skill-class input,
  textarea {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    height: 38px;
    font-size: 15px;
    line-height: 1.35;
    padding: 6px 10px;
    border: 1px solid var(--control);
    color: var(--ink);
    background: var(--field);
    border-radius: 8px;
    font-weight: 550;
    transition:
      border-color 0.15s,
      box-shadow 0.15s;
  }
  select {
    text-overflow: ellipsis;
    padding-right: 4px;
  }
  .spec-analyzer :global(input[type="number"]) {
    appearance: textfield;
    font-variant-numeric: tabular-nums;
    text-align: right;
    height: 34px;
    padding: 4px 8px;
  }
  .spec-analyzer :global(input[type="number"]::-webkit-inner-spin-button),
  .spec-analyzer :global(input[type="number"]::-webkit-outer-spin-button) {
    appearance: none;
  }
  .spec-analyzer :global(input[type="number"]:hover),
  select:hover,
  .save-form input:hover {
    border-color: var(--muted);
  }
  .spec-analyzer :global(input[type="number"]:focus),
  select:focus,
  .save-form input:focus,
  textarea:focus {
    outline: 0;
    border-color: var(--lit);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--lit) 20%, transparent);
  }
  input[type="checkbox"] {
    accent-color: var(--lit);
    width: 16px;
    height: 16px;
    cursor: pointer;
  }
  .spec-analyzer :global(input::placeholder),
  textarea::placeholder {
    color: var(--dim);
  }
  .coefficient-summary {
    display: flex;
    align-items: center;
    gap: 10px 24px;
    font-size: 14px;
    color: var(--soft);
    flex-wrap: wrap;
    padding-top: 15px;
    margin-top: 13px;
    border-top: 1px solid var(--line);
  }
  .coefficient-summary span {
    display: inline-flex;
    gap: 7px;
    align-items: baseline;
  }
  .override {
    color: var(--warm);
    margin-top: 10px;
  }
  .coefficient-summary strong {
    color: var(--ink);
    font-weight: 620;
  }
  .coefficient-summary span:last-child {
    margin-left: auto;
  }
  .coefficient-summary span:last-child strong {
    color: var(--ice);
  }
  .advanced {
    margin-top: 20px;
  }
  .advanced-grid,
  .two-columns,
  .efficiency-grid,
  .damage-ranges {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
  fieldset {
    border-radius: 14px;
    padding: 12px 17px;
  }
  legend {
    font-size: 16px;
    font-weight: 650;
    padding-inline: 6px;
  }
  legend label,
  .check {
    display: inline-flex;
    gap: 8px;
    cursor: pointer;
  }
  fieldset .stack-label,
  fieldset .check,
  fieldset button {
    margin-block: 9px;
  }
  .measurement,
  .actual-controls {
    gap: 12px 24px;
    margin-top: 17px;
  }
  .measurement p {
    margin: 0;
  }
  .file-input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }
  .button:focus-within {
    outline: 2px solid var(--lit);
    outline-offset: 2px;
  }
  textarea {
    height: auto;
    margin: 13px 0;
    font-family: monospace;
    font-size: 14px;
  }
  .support-grid {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
    align-items: center;
    gap: 10px 22px;
    margin-top: 15px;
  }
  .support-grid.hp {
    margin-top: 8px;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .summary-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
    align-items: start;
  }
  .contributions {
    margin-top: 16px;
    display: grid;
    gap: 12px;
  }
  .bar-label,
  .distribution-labels {
    display: flex;
    justify-content: space-between;
    font-size: 14px;
  }
  .bar-track,
  .distribution-line {
    height: 7px;
    background: var(--subtle);
    border-radius: 5px;
    overflow: hidden;
    margin-top: 6px;
  }
  .bar-fill {
    height: 100%;
    border-radius: 5px;
    background: var(--ice);
    transition: width 0.18s;
  }
  .bar-fill.orange {
    background: var(--warm);
  }
  .fine,
  .subnote,
  .split-note {
    font-size: 14px;
    color: var(--soft);
  }
  .split-note {
    margin-top: 12px;
    gap: 5px 24px;
  }
  .efficiency-grid {
    margin-top: 17px;
  }
  .efficiency-grid > div {
    min-width: 0;
  }
  .efficiency-grid h3 {
    font-size: 17px;
    line-height: 1.35;
  }
  .efficiency-grid p {
    margin: 9px 0 13px;
  }
  .analysis-content .efficiency-table :is(td, th) {
    font-size: 14px;
    padding: 10px 8px;
  }
  .efficiency-table td:nth-child(2) {
    color: var(--ice);
    font-weight: 650;
  }
  .data-card {
    overflow-wrap: anywhere;
  }
  .enchant-line {
    display: grid;
    grid-template-columns: minmax(0, 1.75fr) repeat(2, minmax(0, 1fr));
    gap: 10px;
    align-items: center;
    min-height: 45px;
    padding-block: 5px;
  }
  .enchant-line + .enchant-line {
    border-top: 1px solid var(--line);
  }
  .enchant-line.heading {
    color: var(--soft);
    font-size: 14px;
    padding-top: 0;
    text-align: right;
    min-height: 32px;
  }
  .enchant-line strong {
    text-align: left;
  }
  .setting-intro {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3px 18px;
  }
  .distribution {
    height: 82px;
    padding-top: 33px;
    margin: 13px 0;
    position: relative;
  }
  .marker {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    text-align: center;
    color: var(--warm);
    font-size: 14px;
  }
  .marker span {
    display: block;
    font-size: 12px;
  }
  .distribution-line {
    background: linear-gradient(90deg, var(--lit), var(--ice));
    height: 9px;
  }
  .distribution-labels {
    margin-top: 7px;
    color: var(--soft);
  }
  .distribution-summary {
    gap: 7px 20px;
  }
  .distribution-summary strong {
    color: var(--warm);
  }
  .table-title {
    margin: 25px 0 12px;
  }
  .spec-analyzer :global(.table-scroll) {
    overflow: auto;
    background: var(--ui);
    border: 1px solid var(--panel-stroke);
    border-radius: 14px;
  }
  .analysis-content :global(table) {
    width: 100%;
    font-size: 15px;
    border-collapse: collapse;
  }
  .analysis-content :global(table th),
  .analysis-content :global(table td) {
    padding: 12px 16px;
    text-align: right;
  }
  .analysis-content :global(table td:first-child),
  .analysis-content :global(table th:first-child) {
    text-align: left;
  }
  .analysis-content :global(table th) {
    background: var(--hover);
    color: var(--soft);
    font-size: 14px;
    font-weight: 570;
  }
  .analysis-content :global(tbody tr + tr),
  .analysis-content :global(thead + tbody tr:first-child) {
    border-top: 1px solid var(--line);
  }
  .analysis-content :global(tbody tr:hover) {
    background: var(--hover);
  }
  .spec-analyzer :global(.table-scroll td:first-child),
  .spec-analyzer :global(.table-scroll th:first-child) {
    position: sticky;
    left: 0;
    background-color: var(--ui);
  }
  .spec-analyzer :global(.table-scroll th:first-child) {
    background-color: var(--subtle);
  }
  .spec-analyzer :global(.table-scroll td:not(:first-child)),
  .numeric {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .spec-analyzer :global(.table-scroll td:first-child) {
    min-width: 116px;
  }
  .numeric small {
    display: block;
    font-size: 13px;
  }
  .current-cell {
    background: var(--tint);
    color: var(--lit);
  }
  .positive {
    color: var(--ice);
  }
  .negative,
  .validation-error,
  button.negative:not(.icon) {
    color: var(--negative);
  }
  .validation-error {
    margin-block: 13px;
  }
  .filters {
    display: flex;
    gap: 14px;
    margin-top: 18px;
    flex-wrap: wrap;
  }
  .skill-class {
    max-width: 380px;
    flex: 1 1 180px;
  }
  .actual-controls {
    margin-bottom: 24px;
  }
  .actual-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: start;
  }
  .actual-column {
    display: contents;
  }
  .actual-controls label:not(.check) {
    min-width: 160px;
  }
  .damage-ranges {
    margin-top: 18px;
  }
  .damage-ranges strong {
    display: block;
    font-size: 21px;
    font-weight: 650;
    color: var(--ice);
    margin-top: 13px;
  }
  dialog {
    padding: 23px;
    width: min(640px, calc(100vw - 28px));
    max-height: 88svh;
    overflow: auto;
    overflow-wrap: anywhere;
  }
  dialog .section-heading {
    margin-bottom: 9px;
  }
  dialog small {
    color: var(--soft);
    font-size: 14px;
    font-weight: 520;
    margin-left: 5px;
  }
  dialog .actions,
  .save-form {
    margin-top: 16px;
  }
  .save-form {
    margin-bottom: 12px;
  }
  .save-form input {
    flex: 1;
    min-width: 100px;
  }
  .saved-row {
    border-block-start: 1px solid var(--line);
    padding-block: 15px;
    justify-content: space-between;
  }
  .saved-row h3 {
    font-size: 17px;
  }
  .saved-row p {
    font-size: 13px;
  }
  .saved-row .actions {
    margin: 0;
  }
  .saved-row .actions button {
    font-size: 13px;
    min-height: 33px;
    padding-inline: 10px;
  }
  dialog.small {
    width: min(420px, calc(100vw - 28px));
  }
  dialog.small > button:not(.icon) {
    width: 100%;
    margin-top: 10px;
    justify-content: start;
    min-height: 44px;
  }
  .sources {
    justify-content: center;
    gap: 7px 12px;
    margin-top: 38px;
    color: var(--muted);
    font-size: 13px;
  }
  a {
    color: var(--lit);
  }
  a:hover {
    text-decoration: underline;
  }
  .sources button:not(.icon) {
    font-size: 13px;
    padding-inline: 10px;
    min-height: 31px;
  }
  .report-wrap {
    position: fixed;
    left: -12000px;
    top: 0;
    pointer-events: none;
  }
  .report-content {
    width: 900px;
    padding: 28px;
    --ui: white;
    --ink: #1b2036;
    --soft: #50556b;
    --line: #d9dbe5;
    --panel-stroke: #ddd;
    --hover: #eef0f8;
    --subtle: #dddded;
    --ice: #11786c;
    --lit: #54439a;
    --warm: #ad6613;
    --negative: #a63040;
    color: var(--ink);
    background: white;
  }
  .report-content h1 {
    font: 650 31px var(--font-display);
  }
  .report-content h2 {
    font-size: 17px;
    margin: 22px 0 9px;
  }
  .report-content h3 {
    font-size: 14px;
    margin-block: 8px;
  }
  .report-content p {
    font-size: 12px;
  }
  .report-content .table-scroll {
    overflow: visible;
  }
  .report-content table th,
  .report-content table td {
    font-size: 10px;
    padding: 6px 9px;
  }
  .report-content .two-columns {
    grid-template-columns: 1fr 1fr;
  }
  @media (max-height: 850px) and (min-width: 761px) {
    .tabs {
      margin-bottom: 14px;
    }
    .tabs button {
      padding: 0 0 10px;
    }
    .common-settings {
      padding-block: 13px;
      margin-bottom: 18px;
    }
  }
  @container (min-width:914px) {
    .shared-fields {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, 1.2fr) 85px minmax(0, 1.2fr) 85px;
    }
    .shared-fields :global(.spec-number:nth-child(n)) {
      grid-column: auto;
      grid-row: auto;
      display: flex;
      align-items: stretch;
      flex-direction: column;
      padding: 0;
      gap: 6px;
    }
    .shared-fields :global(.spec-number span) {
      font-size: 0;
    }
    .shared-fields :global(.spec-number span:after) {
      content: "Level";
      font-size: 14px;
    }
    .shared-fields :global(.spec-number input) {
      height: 38px;
    }
  }
  @container (max-width:1160px) {
    .actual-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .actual-column {
      display: grid;
      gap: 20px;
      min-width: 0;
    }
    .support-grid.hp {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .data-card {
      padding: 16px;
    }
  }
  @container (min-width:770px) and (max-width:913px) {
    .shared-fields {
      grid-template-columns: 1fr 1fr 145px;
      gap: 12px;
    }
    .shared-fields :global(.spec-number:nth-child(4)) {
      grid-column: 3;
      grid-row: 1;
    }
    .shared-fields :global(.spec-number:nth-child(6)) {
      grid-column: 3;
      grid-row: 2;
    }
    .shared-fields > label:nth-child(2) {
      grid-row: 2;
      grid-column: 1;
    }
    .shared-fields :global(.spec-number) {
      grid-template-columns: minmax(0, 1fr) 65px;
      align-self: end;
    }
    .coefficient-summary span:last-child {
      margin-left: 0;
    }
    .coefficient-summary {
      gap: 6px 18px;
      font-size: 13px;
    }
  }
  @container (max-width:820px) {
    .tabs button {
      font-size: 14px;
    }
    .tabs {
      gap: 17px;
    }
    .summary-grid,
    .efficiency-grid,
    .two-columns {
      grid-template-columns: 1fr;
    }
  }
  @container (max-width:769px) {
    .tabs button.optional:not(.active) {
      display: none;
    }
    .tabs .overflow {
      display: grid;
      place-items: center;
      min-width: 30px;
    }
    .tabs button {
      padding: 0 0 10px;
    }
    .tabs {
      margin-bottom: 13px;
      gap: 20px;
    }
    .page-actions button span {
      display: none;
    }
    .page-actions button:not(.icon) {
      padding-inline: 9px;
    }
    .page-actions {
      gap: 6px;
    }
    .common-settings,
    .import-section,
    .support-settings,
    .formula-note,
    .setting-intro,
    fieldset {
      padding: 14px;
      border-radius: 14px;
    }
    .common-settings {
      margin-bottom: 17px;
    }
    .common-settings h2 {
      font-size: 17px;
    }
    .common-settings .sheen {
      display: none;
    }
    .common-settings button:not(.icon) {
      font-size: 13px;
      padding-inline: 9px;
      min-height: 34px;
      gap: 5px;
    }
    .common-settings .section-heading {
      gap: 5px;
    }
    .shared-fields {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 9px;
    }
    .shared-fields > label,
    .class-field {
      gap: 4px;
      font-size: 13px;
    }
    .shared-fields :global(.spec-number) {
      font-size: 13px;
      grid-template-columns: minmax(0, 1fr) 65px;
      gap: 5px;
    }
    .shared-fields :global(.spec-number:nth-child(4)) {
      grid-column: 1;
      grid-row: 3;
    }
    .shared-fields :global(.spec-number:nth-child(6)) {
      grid-column: 2;
      grid-row: 3;
    }
    .shared-fields :global(.spec-number span) {
      font-size: 0;
    }
    .shared-fields :global(.spec-number span:after) {
      content: "Level";
      font-size: 13px;
    }
    .coefficient-summary {
      gap: 8px 14px;
      font-size: 13px;
      margin-top: 10px;
      padding-top: 10px;
    }
    .coefficient-summary span:last-child {
      margin-left: 0;
    }
    .support-grid,
    .support-grid.hp,
    .actual-grid,
    .advanced-grid,
    .damage-ranges,
    .setting-intro {
      grid-template-columns: 1fr;
      gap: 12px;
    }
    .actual-controls {
      gap: 11px;
    }
    .actual-controls label:not(.check) {
      min-width: 0;
      flex: 1 1 42%;
    }
    .actual-controls .check {
      font-size: 14px;
    }
    h2 {
      font-size: 20px;
    }
    h3 {
      font-size: 17px;
    }
    .section-heading .actions {
      gap: 6px;
    }
    .section-heading .actions button {
      padding-inline: 8px;
      font-size: 13px;
    }
    .spec-analyzer :global(input[type="number"]),
    select,
    .save-form input,
    .skill-class input,
    textarea {
      font-size: 16px;
      padding-inline: 5px;
    }
    .analysis-content :global(table th),
    .analysis-content :global(table td) {
      padding: 11px 8px;
      font-size: 13px;
    }
    .spec-analyzer :global(.table-scroll td:first-child) {
      min-width: 94px;
    }
    .distribution-labels {
      font-size: 12px;
      text-align: center;
      gap: 6px;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    .distribution {
      height: 92px;
    }
    .analysis-content .efficiency-table :is(td, th) {
      font-size: 13px;
      padding-inline: 5px;
    }
    .enchant-line {
      font-size: 14px;
      gap: 6px;
    }
    .sources button:not(.icon) {
      display: none;
    }
    .sources {
      font-size: 12px;
    }
    dialog {
      padding: 15px;
    }
    .saved-row .actions {
      gap: 5px;
    }
    .saved-row .actions button {
      padding-inline: 8px;
    }
  }
  @container (max-width:350px) {
    .tabs {
      gap: 9px;
    }
    .tabs button {
      font-size: 13px;
    }
    .tabs .overflow {
      min-width: 23px;
    }
    .page-actions button:not(.icon) {
      min-height: 32px;
      padding-inline: 7px;
    }
    .section-heading .actions button {
      font-size: 12px;
      padding-inline: 7px;
    }
    .section-heading .actions button :global(svg) {
      display: none;
    }
    .common-settings .section-heading button {
      font-size: 12px;
      padding-inline: 7px;
    }
    .common-settings button :global(svg) {
      display: none;
    }
    .shared-fields > label,
    .class-field {
      font-size: 12px;
    }
    .common-settings h2 {
      font-size: 16px;
    }
  }
  @media print {
    .spec-analyzer > :global(:not(.report-wrap)) {
      display: none !important;
    }
    .spec-analyzer {
      display: block;
      container-type: normal;
      max-width: none;
      padding: 0;
    }
    .report-wrap {
      position: static;
    }
    .report-content {
      width: 100%;
      padding: 0;
    }
  }
</style>
