<script lang="ts">
  import ArrowLeftRight from "@lucide/svelte/icons/arrow-left-right";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Info from "@lucide/svelte/icons/info";
  import Settings from "@lucide/svelte/icons/sliders-horizontal";
  import MapPin from "@lucide/svelte/icons/map-pin";
  import * as E from "#lib/spec-engine/engine.js";
  import type { SavedSpec } from "#lib/spec-engine/persistence.ts";
  import { type Profile, profile, restore, damageRows, inputRows } from "./build";
  import { fmt, compact, percent, ratio, label, skillLabel } from "./format";
  import NumberField from "./NumberField.svelte";

  let {
    current,
    saves,
    onchoose,
    left = $bindable(),
    right = $bindable(),
    manage,
    load,
  }: {
    current: Profile;
    onchoose: () => void;
    saves: SavedSpec[];
    left: string;
    right: string;
    manage: () => void;
    load: (id: string) => void;
  } = $props();

  function select(id: string) {
    const save = saves.find((s) => s.id === id);
    const p = save ? profile(restore(save.data)) : current;
    const side = p.hybrid ? "Hybrid" : p.build.stats.isPhysicalJob ? "Physical" : "Magical";
    const job = label(p.build.selectedJob) + " · " + side;
    const summon = label(p.build.selectedSummon);
    const customDirect = p.build.calculationSettings.useCustomDirectHitCoef;
    const customPlacement = p.build.calculationSettings.useCustomPlacementCoefs;
    const direct = customDirect
      ? "Custom direct"
      : p.directSkill
        ? skillLabel(p.directSkill) + " Lv. " + p.build.directHitLevel
        : "No direct skill";
    const placement = customPlacement
      ? "Custom placement"
      : p.placementSkill
        ? skillLabel(p.placementSkill) + " Lv. " + p.build.placementLevel
        : "No placement skill";
    return { p, id, name: save?.name ?? "My build", job, summon, direct, placement };
  }
  let a = $derived(select(left));
  let b = $derived(select(right));
  let abbreviate = $derived(a.name === b.name || a.name.length > 9 || b.name.length > 9);
  // Swapping columns must not silently change the target or damage rules.
  let source = $state<string>();
  let basis = $derived(source === b.id ? b : a);
  let context = $derived(basis.p.build.calculationSettings);
  let target = $state<string>();
  let backRate = $state<number>();
  let mode = $state<E.DamageMode>();
  let custom = $state<boolean>();
  let settingsOpen = $state(false);
  let showAll = $state(false);
  let exact = $state(false);
  let selectedDungeon = $derived(
    E.dungeons.find((d) => d.name === (target ?? basis.p.build.selectedDungeon)) ?? E.dungeons[0],
  );
  let hasCustom = $derived(
    context.useCustomDungeonStats ||
      [context.normalGuard, context.bossGuard, context.normalElasticity, context.bossElasticity].some(
        (value) => value !== undefined,
      ),
  );
  let customDef = $derived(custom ?? hasCustom);
  let dungeon = $derived(
    E.resolveDungeon(selectedDungeon, customDef ? context : E.DEFAULT_SPEC_CALCULATION_SETTINGS),
  );
  let options = $derived({
    damageMode: mode ?? context.damageMode,
    backAttackRate: backRate ?? context.backAttackRate,
  });
  let result = $derived(damageRows(a.p, b.p, dungeon, options));
  let inputs = $derived(inputRows(a.p, b.p));
  let changes = $derived(inputs.filter((row) => row.before !== row.after));
  let same = $derived(
    a.job === b.job && a.summon === b.summon && a.direct === b.direct && a.placement === b.placement,
  );
  let estimate = $derived(
    [a, b].some(
      ({ p }) =>
        p.placementSkill &&
        !p.build.calculationSettings.useCustomPlacementCoefs &&
        p.placementSkill.coefficientSource !== "effect",
    ),
  );
  let unverified = $derived(
    [a, b].some(
      ({ p }) =>
        p.directSkill &&
        !p.build.calculationSettings.useCustomDirectHitCoef &&
        p.directSkill.coefficientSource !== "effect",
    ),
  );
  let missing = $derived(result.some((r) => !Number.isFinite(r.before) || !Number.isFinite(r.after)));
  const number = (n: number) =>
    Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 6 }) : "—";
  const icon = (key: string) =>
    key.startsWith("weaponAttr")
      ? "/enhancement-calculator/equipment/weapon-kaullini.png"
      : key.startsWith("crit")
        ? "/images/dungeon-earnings/buffs/mysterious-critical-damage-amplifier.png"
        : key.includes("Dmg")
          ? "/images/dungeon-earnings/buffs/combat-elixir.png"
          : "/enhancement-calculator/equipment/badge2.png";

  function swap() {
    source = basis.id;
    [left, right] = [right, left];
  }
  function choose(first: boolean, id: string) {
    if ((first ? right : left) === id) return swap();
    onchoose();
    source = undefined;
    custom = undefined;
    if (first) left = id;
    else right = id;
  }
</script>

{#snippet columns()}
  {#each [a, b] as item, i (i)}
    <th class={{ short: abbreviate }} title={item.name} aria-label={(i ? "B" : "A") + " · " + item.name}>
      <span>{item.name}</span><b>{i ? "B" : "A"}</b>
    </th>
  {/each}
{/snippet}

{#if !saves.length}
  <article class="panel empty">
    <img src="/enhancement-calculator/equipment/weapon-kaullini.png" alt="" />
    <h2>Compare your builds</h2>
    <p>
      Save your current build, then change a stat or load another setup to see how your damage changes.
    </p>
    <button class="control" onclick={manage}>Save my build</button>
  </article>
{:else}
  <div class="pair">
    {#each [a, b] as item, i (i)}
      {#if i === 1}<button class="swap" aria-label="Swap builds" title="Swap builds" onclick={swap}>
          <ArrowLeftRight size={18} />
        </button>{/if}
      <div class={['build panel', { second: i === 1 }]}>
        <span class="ident">{i ? "B" : "A"}</span>
        <label class="choice">
          <small>{i ? "Compare with" : "Baseline"}</small>
          <span class="select">
            <b>{item.name}</b><ChevronDown size={16} />
            <select
              aria-label={i ? "Compare with" : "Baseline"}
              value={item.id}
              onchange={(e) => choose(!i, e.currentTarget.value)}
              title={item.name}
            >
              <option value="">My build</option>
              {#each saves as save (save.id)}
                <option value={save.id}>
                  {save.name}{saves.some((other) => other.id !== save.id && other.name === save.name)
                    ? " · " + new Date(save.createdAt).toLocaleString()
                    : ""}
                </option>
              {/each}
            </select>
          </span>
        </label>
        <div class="power">{fmt(item.p.power)}<small>Combat power</small></div>
      </div>
    {/each}
  </div>
  <div class="context">
    <label class="select dungeon">
      {#if selectedDungeon.name === "플레로마"}<img src="/npc/1331.png" alt="" />{:else}<span class="pin">
          <MapPin size={19} />
        </span>{/if}
      <b>{label(selectedDungeon.name)}</b><ChevronDown size={15} />
      <select
        aria-label="Comparison dungeon"
        value={selectedDungeon.name}
        onchange={(e) => {
          target = e.currentTarget.value;
          custom = false;
        }}
      >
        {#each E.dungeons as d (d.name)}<option value={d.name}>{label(d.name)}</option>{/each}
      </select>
    </label>
    <span class="job">{same ? a.job : "Different setups"}</span>
    {#if same}<span class="extra">{a.summon}</span><span class="extra">{a.direct}</span><span
        class="extra"
      >
        {a.placement}
      </span>{/if}
    <button
      class="settings"
      aria-label="Comparison settings"
      aria-expanded={settingsOpen}
      onclick={() => (settingsOpen = !settingsOpen)}
    >
      <Settings size={17} /><span>Settings</span>
    </button>
  </div>
  {#if settingsOpen || !same}
    <div class="panel options">
      {#each [a, b] as item, i (i)}
        <div class="setup">
          <b>{i ? "B" : "A"} · {item.name}</b><span>
            {item.job} · {item.summon} · {item.direct} · {item.placement}
          </span>
          {#if item.id}<button class="control" onclick={() => load(item.id)}>
              Load {i ? "B" : "A"}
            </button>{/if}
        </div>
      {/each}
      {#if settingsOpen}
        <div class="config">
          <NumberField
            label="Back attack rate %"
            min={0}
            max={100}
            bind:value={() => options.backAttackRate, (v) => (backRate = v)}
          />
          {#if hasCustom}<label>
              <input type="checkbox" bind:checked={() => customDef, (v) => (custom = v)} /> Use {basis ===
              a
                ? "A"
                : "B"}’s custom defenses
            </label>{/if}
          <label><input type="checkbox" bind:checked={exact} /> Full damage values</label>
          <button
            class="control"
            onclick={() => {
              source = undefined;
              target = undefined;
              mode = undefined;
              backRate = undefined;
              custom = undefined;
            }}
          >
            Use A’s settings
          </button>
        </div>
        <p>
          Both builds use the same dungeon, defenses, damage mode and back attack rate. Each keeps its own
          skills and bonuses. Enchant previews are excluded. Changes here only affect this comparison.
        </p>
      {/if}
    </div>
  {/if}
  <div class="results">
    <article class="panel damage">
      <div class="spread">
        <h3>Dungeon damage <span class="sheen" aria-hidden="true"></span></h3>
        <label class="control select">
          {options.damageMode === "average" ? "Average" : "Maximum"}<ChevronDown size={15} />
          <select
            aria-label="Comparison damage mode"
            value={options.damageMode}
            onchange={(e) => (mode = e.currentTarget.value as E.DamageMode)}
          >
            <option value="average">Average</option><option value="maximum">Maximum</option>
          </select>
        </label>
      </div>
      <div class={{ precise: exact }}>
        <table aria-label="Dungeon damage">
          <thead>
            <tr>
              <th>Damage</th>{@render columns()}<th> Change </th>
            </tr>
          </thead>
          <tbody>
            {#each result as row (row.kind + row.target)}
              <tr>
                <th scope="row">
                  {row.target === "boss" ? "Boss" : "Normal"} · {row.kind === "placement"
                    ? "Placement"
                    : "Direct"}
                </th>
                <td title={fmt(row.before)}>{exact ? fmt(row.before) : compact(row.before)}</td>
                <td title={fmt(row.after)}>{exact ? fmt(row.after) : compact(row.after)}</td>
                <td class={{ positive: row.after > row.before, negative: row.after < row.before }}>
                  {row.before && Number.isFinite(row.after) ? percent(ratio(row.before, row.after)) : "—"}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="notice">
        <Info size={16} /><span>
          {number(options.backAttackRate)}% back attacks.
          {#if customDef}
            Using {basis === a ? "A" : "B"}’s custom defenses.{/if}
          {#if estimate}
            Placement uses a community estimate.{/if}
          {#if unverified}
            Direct coefficients need review.{/if}
          {#if missing}
            A skill is missing or its damage is unavailable.{/if}
          {#if result.some((r) => r.before === 0)}
            Percentage change is unavailable for a zero baseline.{/if}
        </span>
      </p>
    </article>
    <aside class="panel changes">
      <h3>Changed inputs <span class="count">{changes.length}</span></h3>
      {#each changes.slice(0, 4) as row (row.name)}
        {const delta = $derived(row.after - row.before)}
        <div class="change">
          <div class="spread">
            <b><img alt="" src={icon(row.key)} />{row.name}</b><strong
              class={{ positive: delta > 0, negative: delta < 0 }}
            >
              {delta > 0 ? "+" : ""}{number(delta)}
            </strong>
          </div>
          <div class="values">{number(row.before)}<ArrowRight size={16} />{number(row.after)}</div>
        </div>
      {:else}
        <p>
          The stat inputs match.{#if !same}
            Class, skills or summons differ.{/if}
        </p>
      {/each}
      <button class="spread more" aria-expanded={showAll} onclick={() => (showAll = !showAll)}>
        {showAll ? "Hide all stats" : "See all stats"}{#if !showAll && changes.length > 4}
          ({changes.length - 4} more changes){/if}
        {#if showAll}<ChevronDown size={15} />{:else}<ChevronRight size={15} />{/if}
      </button>
    </aside>
    {#if showAll}
      <article class="panel all">
        <h3>All stat inputs</h3>
        <table>
          <thead><tr><th>Stat</th>{@render columns()}<th>Change</th></tr></thead>
          <tbody>
            {#each inputs as row (row.name)}
              {const delta = $derived(row.after - row.before)}
              <tr>
                <th scope="row">{row.name}</th><td>{number(row.before)}</td><td>{number(row.after)}</td>
                <td class={{ positive: delta > 0, negative: delta < 0 }}>
                  {delta > 0 ? "+" : ""}{number(delta)}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </article>
    {/if}
  </div>
{/if}

<style>
  .panel {
    background: var(--ui);
    border: 1px solid var(--panel-stroke);
    border-radius: 17px;
    padding: 23px;
    min-width: 0;
  }
  .pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 50px minmax(0, 1fr);
    align-items: center;
  }
  .build {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 20px;
    background: linear-gradient(110deg, var(--tint), var(--ui));
    border-color: color-mix(in srgb, var(--line), var(--lit) 23%);
  }
  .second {
    background: linear-gradient(110deg, color-mix(in srgb, var(--ui), var(--ice) 13%), var(--ui));
    border-color: color-mix(in srgb, var(--line), var(--ice) 23%);
  }
  .ident,
  .pin,
  .swap {
    display: grid;
    place-items: center;
    flex: none;
  }
  .ident {
    width: 47px;
    height: 47px;
    color: #e1d4ff;
    font: 650 25px var(--font-display);
    border-radius: 50%;
    background: #4f3e84;
    box-shadow:
      inset 0 0 0 2px #463572,
      inset 0 0 0 3px #9583dc;
    border: 1px solid #8771be;
  }
  .second .ident {
    color: #b7faf1;
    border-color: #529e9c;
    box-shadow:
      inset 0 0 0 2px #29505b,
      inset 0 0 0 3px #75dbcf;
    background: #236367;
  }
  .choice {
    min-width: 0;
    flex: 1;
    cursor: pointer;
  }
  small {
    display: block;
    font-size: 14px;
    color: var(--soft);
    font-weight: 470;
    letter-spacing: -0.015em;
  }
  .select {
    display: inline-flex;
    max-width: 100%;
    gap: 10px;
    align-items: center;
    position: relative;
    border-radius: 5px;
    color: var(--ink);
    vertical-align: top;
  }
  .select:focus-within {
    outline: 2px solid var(--lit);
    outline-offset: 3px;
  }
  .select:hover,
  .more:hover,
  .settings:hover {
    color: var(--warm);
  }
  .select b,
  thead th,
  .job {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .choice b {
    font-size: 21px;
    font-weight: 670;
    letter-spacing: -0.03em;
  }
  select {
    position: absolute;
    inset: 0;
    opacity: 0;
    width: 100%;
    height: 100%;
  }
  .power {
    font-size: 22px;
    text-align: right;
    font-weight: 670;
    letter-spacing: -0.03em;
    overflow-wrap: anywhere;
  }
  .swap {
    margin: auto;
    color: var(--lit);
    width: 36px;
    height: 36px;
    border-radius: 50%;
    transition: transform 0.25s;
  }
  .swap:hover {
    transform: rotate(180deg);
    background: var(--hover);
  }
  .context,
  .settings,
  .spread,
  .change b,
  h3,
  .values,
  .notice,
  .control,
  .setup,
  .config {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .context {
    margin: 18px 0;
    color: var(--soft);
    gap: 20px;
    font-size: 15px;
    padding: 0 6px;
  }
  .dungeon {
    max-width: 42%;
  }
  .context img,
  .pin {
    width: 43px;
    height: 43px;
    border-radius: 10px;
    background: var(--shade);
    color: var(--lit);
  }
  .job {
    border-inline: 1px solid var(--control);
    padding-inline: 22px;
  }
  .settings {
    margin-left: auto;
    color: var(--lit);
    padding: 8px 0;
  }
  .options {
    margin-bottom: 18px;
    padding-block: 10px;
    font-size: 14px;
  }
  .options p,
  .changes p,
  .empty p {
    color: var(--soft);
    font-size: 15px;
    margin: 12px 0;
  }
  .setup,
  .config {
    flex-wrap: wrap;
    min-height: 43px;
    padding-block: 5px;
    overflow-wrap: anywhere;
  }
  .setup span {
    color: var(--soft);
  }
  .setup button,
  .config button {
    margin-left: auto;
  }
  .config {
    border-top: 1px solid var(--line);
    margin-top: 6px;
    gap: 12px;
  }
  .empty {
    text-align: center;
    padding-block: 52px;
  }
  .empty img {
    margin: 0 auto 16px;
    width: 48px;
    image-rendering: pixelated;
  }
  .empty p {
    max-width: 402px;
    margin: 12px auto 24px;
  }
  .empty button {
    margin-inline: auto;
    background: var(--tint);
    color: var(--lit);
  }
  .results {
    font-size: 16px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 32%;
    gap: 21px;
    align-items: start;
  }
  .spread {
    justify-content: space-between;
  }
  .damage > .spread {
    padding-bottom: 8px;
  }
  .control {
    font-size: 14px;
    height: 37px;
    padding-inline: 13px;
    border-radius: 9px;
    border: 1px solid var(--control);
    gap: 8px;
  }
  .control:hover {
    background: var(--hover);
  }
  .precise {
    overflow: auto;
  }
  .precise table {
    min-width: 640px;
    font-size: 14px;
  }
  .precise th:first-child {
    width: 26%;
  }
  table {
    width: 100%;
    table-layout: fixed;
    text-align: right;
  }
  tr {
    height: 59px;
    border-bottom: 1px solid var(--line);
  }
  th,
  td {
    font-weight: inherit;
    overflow-wrap: anywhere;
  }
  tr:hover {
    background: var(--hover);
  }
  th:first-child {
    text-align: left;
    width: 33.33%;
    padding-right: 8px;
  }
  thead b {
    display: none;
  }
  @container (max-width:745px) {
    thead th.short span {
      display: none;
    }
    thead th.short b {
      display: inline;
    }
  }
  @container (max-width:335px) {
    thead th span {
      display: none;
    }
    thead th b {
      display: inline;
    }
  }
  thead th + th {
    padding-left: 6px;
  }
  thead tr {
    height: 50px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 530;
  }
  thead th:nth-child(2) {
    color: var(--lit);
  }
  thead th:nth-child(3),
  .positive {
    color: var(--ice);
  }
  .negative {
    color: var(--negative);
  }
  .positive,
  .negative {
    font-weight: 640;
  }
  .notice {
    margin-top: 18px;
    background: var(--hover);
    color: var(--soft);
    padding: 12px 15px;
    font-size: 14px;
    border-radius: 9px;
  }
  :is(.panel, .context) :global(svg) {
    flex: none;
  }
  .count {
    font:
      650 14px/22px "DM Sans Variable",
      sans-serif;
    background: var(--subtle);
    border-radius: 7px;
    text-align: center;
    padding-inline: 8px;
    color: var(--lit);
  }
  .change {
    padding: 22px 0;
    border-bottom: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
  .change b {
    font-weight: 570;
  }
  .change img {
    width: 28px;
    flex: none;
    image-rendering: pixelated;
  }
  .values {
    color: var(--soft);
    margin: 9px 0 0 38px;
    font-size: 15px;
  }
  .more {
    color: var(--lit);
    font-size: 15px;
    margin-top: 20px;
    width: 100%;
    min-height: 22px;
  }
  .all {
    grid-column: 1/-1;
  }
  .all tr {
    height: 42px;
  }
  @media (max-height: 850px) and (min-width: 761px) {
    .build {
      padding: 13px 16px;
    }
    .context {
      margin: 11px 0;
    }
    .damage tr {
      height: 50px;
    }
    .notice {
      margin-top: 13px;
    }
    .damage,
    .changes {
      padding: 18px;
    }
    .change {
      font-size: 15px;
    }
    .damage thead tr {
      height: 41px;
    }
  }
  @container (max-width:970px) {
    .build {
      gap: 12px;
      padding: 15px;
    }
    .ident {
      width: 38px;
      height: 38px;
      font-size: 20px;
    }
    .context {
      font-size: 14px;
      gap: 12px;
    }
    .context img,
    .pin {
      width: 36px;
      height: 36px;
    }
    .job {
      padding-inline: 12px;
    }
    .results {
      font-size: 14px;
      gap: 13px;
      grid-template-columns: minmax(0, 1fr) 34%;
    }
    .damage,
    .changes {
      padding: 16px;
    }
    .change img {
      width: 24px;
    }
    .change b {
      gap: 7px;
    }
    .change {
      padding-block: 18px;
    }
    .values {
      margin-left: 31px;
    }
    .extra {
      max-width: 160px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  @container (max-width:745px) {
    .pair {
      position: relative;
      gap: 12px;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
    .panel {
      border-radius: 14px;
    }
    .build {
      align-self: stretch;
      flex-direction: column;
      align-items: stretch;
      gap: 0;
      padding: 11px 13px;
      position: relative;
    }
    .ident {
      position: absolute;
      right: 10px;
      top: 10px;
      width: 26px;
      height: 26px;
      font-size: 16px;
    }
    .choice {
      display: block;
    }
    .choice .select {
      margin-top: 9px;
      align-items: flex-start;
      gap: 4px;
      max-width: 100%;
      display: flex;
    }
    small {
      font-size: 12px;
    }
    .choice b {
      font-size: 17px;
      line-height: 1.2;
      white-space: normal;
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      line-clamp: 3;
      -webkit-box-orient: vertical;
    }
    .choice :global(svg) {
      margin: 2px 5px 0 auto;
      flex: none;
    }
    .power {
      font-size: 18px;
      text-align: left;
      margin-top: 10px;
    }
    .swap {
      position: absolute;
      top: 40%;
      left: 50%;
      transform: translate(-50%);
      border: 1px solid var(--control);
      width: 32px;
      height: 32px;
      background: var(--ui);
      z-index: 1;
    }
    .swap:hover {
      transform: translate(-50%) rotate(180deg);
      background: var(--tint);
    }
    .settings span,
    .damage .sheen,
    .extra {
      display: none;
    }
    .context {
      padding: 0;
      margin: 12px 0;
      gap: 9px;
      font-size: 14px;
    }
    .context img,
    .pin {
      width: 32px;
      height: 32px;
    }
    .dungeon {
      gap: 6px;
    }
    .results {
      display: block;
    }
    .options,
    .damage,
    .changes,
    .all {
      padding: 13px;
    }
    .damage h3 {
      font-size: 17px;
    }
    .control {
      height: 32px;
      font-size: 13px;
      padding-inline: 9px;
    }
    .setup {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 3px;
    }
    .setup span {
      grid-column: 1;
      grid-row: 2;
    }
    .setup button {
      grid-column: 2;
      grid-row: 1/3;
    }
    .damage tr,
    .all tr {
      font-size: 13px;
      height: 52px;
    }
    .damage thead tr,
    .all thead tr {
      font-size: 12px;
      height: 36px;
    }
    .notice {
      margin-top: 12px;
      font-size: 13px;
      padding: 10px 12px;
    }
    .changes,
    .all {
      margin-top: 12px;
    }
    .changes {
      font-size: 16px;
    }
    .change {
      padding: 14px 0;
    }
    .change img {
      width: 28px;
    }
    .values {
      margin-left: 38px;
    }
  }
  @container (max-width:335px) {
    .context {
      font-size: 13px;
    }
    .job {
      padding-inline: 6px;
    }
    .damage,
    .changes,
    .all {
      padding: 10px;
    }
    .damage h3 {
      font-size: 16px;
    }
    .damage tr,
    .all tr {
      font-size: 12px;
    }
    .choice small {
      font-size: 11px;
    }
    .ident {
      width: 20px;
      height: 20px;
      right: 5px;
      top: 7px;
      font-size: 13px;
    }
    .choice b {
      font-size: 15px;
    }
  }
</style>
