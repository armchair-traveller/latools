<script lang="ts">
  import * as E from "#lib/spec-engine/engine.js";
  import { bonusRows, type Profile } from "./build";
  import { fmt } from "./format";

  let { stats = $bindable(), current }: { stats: E.BaseStats; current: Profile } = $props();
  let { computed, computedSides, hybrid, indicators, sideIndicators } = $derived(current);
  let sideStats = $derived(E.ensureHybridCombatStats(stats));
  const sides = ["physical", "magical"] as const;
  const active = (side: E.CombatSide) => hybrid || stats.isPhysicalJob === (side === "physical");
  const total = (key: string, side: E.CombatSide) =>
    active(side) ? fmt(hybrid ? computedSides[side][key] : computed[key]) : "—";
  const raw = (key: E.BaseStatKey, side?: E.CombatSide) => (side && hybrid ? sideStats[side][key] : stats[key]);
  function update(key: E.BaseStatKey, value: string, side?: E.CombatSide) {
    const parsed = Math.max(0, Number(value) || 0);
    const number = key === "penetration" ? Math.min(100, parsed) : parsed;
    if (side && hybrid) stats = E.updateHybridCombatStat(stats, side, key, number);
    else stats[key] = number;
  }
  const inputValue = (n: number | undefined) => (n ? Number(n.toFixed(6)) : "");
  const totalRows = [
    ["Strength / Magic", "strMag"],
    ["Weapon / Element", "weaponAttr"],
    ["Critical damage", "critDmg"],
    ["Minimum damage", "minDmg"],
    ["Maximum damage", "maxDmg"],
    ["Fixed damage", "fixedDmg"],
  ];
  const editable = [
    ["Penetration %", "penetration"],
    ["Back attack damage", "backAttackDmg"],
  ] as const;
</script>

{#snippet field(key: E.BaseStatKey, label: string, side?: E.CombatSide)}
  <input
    aria-label={label}
    type="number"
    min="0"
    max={key === "penetration" ? 100 : undefined}
    step="any"
    value={inputValue(raw(key, side))}
    placeholder="0"
    oninput={(e) => update(key, e.currentTarget.value, side)}
  />
{/snippet}
<div class="status-panels">
  <section aria-label="Ability details">
    <div class="heading">
      <h3><img alt="" class="mascot" src="/art/priring.png" />Ability details</h3>
      <span class="power"><small>Combat power</small>{fmt(current.power)}</span>
    </div>
    <div class="line head"><span>Stats</span><span>Physical</span><span>Magic</span></div>
    {#each totalRows as row (row[1])}
      <div class="line">
        <span>{row[0]}</span>{#each sides as side (side)}<strong>{total(row[1], side)}</strong>{/each}
      </div>
    {/each}
    {#each editable as row (row[1])}
      <div class="line">
        <span>{row[0]}</span>
        {#each sides as side (side)}
          {#if active(side)}{@render field(
              row[1],
              side + " " + row[0].toLowerCase(),
              side,
            )}{:else}<strong>—</strong>{/if}
        {/each}
      </div>
    {/each}
    <div class="line head"><span>Monster</span><span>Normal</span><span>Boss</span></div>
    <div class="line">
      <span>Extra damage</span><strong>{fmt(computed.normalExtraDmg)}</strong><strong>
        {fmt(computed.bossExtraDmg)}
      </strong>
    </div>
    <div class="line">
      <span>Domination %</span>{@render field("normalDomination", "Normal domination")}{@render field(
        "bossDomination",
        "Boss domination",
      )}
    </div>
  </section>
  <section aria-label="Additional details">
    <div class="heading">
      <h3><img src="/images/dungeon-earnings/buffs/critical-oil.png" alt="" />Additional stats</h3>
    </div>
    <div class="line head"><span>Bonus</span><span>Flat +</span><span>Final %</span></div>
    {#each bonusRows as row (row[1])}
      {const shared = $derived(row[1].includes("Extra"))}
      {#each sides.filter((side) => (shared ? side === "physical" : active(side))) as side (side)}
        {const suffix = $derived(hybrid && !shared ? (side === "physical" ? " (P)" : " (M)") : "")}
        <div class="line">
          <span>{row[0]}{suffix}</span>
          {@render field(row[1], row[0] + " flat bonus " + side, shared ? undefined : side)}
          {@render field(row[2], row[0] + " percent bonus " + side, shared ? undefined : side)}
        </div>
      {/each}
    {/each}
    {#each sides.filter(active) as side (side)}
      <div class="line">
        <span class="double">
          Strength / Magic efficiency %{hybrid ? (side === "physical" ? " (P)" : " (M)") : ""}
        </span>
        {@render field("strMagEfficiency", "Strength Magic efficiency percent " + side, side)}
      </div>
    {/each}
    <div class="line head"><span>Indicators</span><span>Physical</span><span>Magic</span></div>
    {#each ["direct", "summon"] as kind (kind)}
      <div class="line">
        <span>{kind === "direct" ? "Direct hit" : "Summon hit"}</span>
        {#each sides as side (side)}<strong>
            {active(side)
              ? fmt((hybrid ? sideIndicators[side] : indicators)[kind as "direct" | "summon"].value)
              : "—"}
          </strong>{/each}
      </div>
    {/each}
  </section>
</div>

<style>
  .status-panels {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
    margin-bottom: 18px;
    font-size: 15px;
  }
  section {
    border-radius: 17px;
    border: 1px solid var(--panel-stroke);
    background: var(--ui);
    padding: 0 22px 15px;
  }
  .heading,
  h3 {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .heading {
    justify-content: space-between;
    min-height: 80px;
    flex-wrap: wrap;
    margin-inline: -22px;
    border-radius: 17px 17px 0 0;
    padding: 12px 22px;
    background: linear-gradient(115deg, var(--tint), var(--ui));
  }
  section + section .heading {
    background: linear-gradient(115deg, color-mix(in srgb, var(--ui), var(--ice) 12%), var(--ui));
  }
  .mascot {
    display: block;
    width: 33px;
    height: 35px;
    object-fit: contain;
    image-rendering: auto;
  }
  img {
    width: 30px;
    height: 30px;
    image-rendering: pixelated;
  }
  .power {
    text-align: right;
    color: var(--warm);
    font-size: 22px;
    font-weight: 680;
    letter-spacing: -0.03em;
  }
  small {
    display: block;
    color: var(--soft);
    font-size: 13px;
    font-weight: 500;
    letter-spacing: -0.01em;
  }
  .line {
    display: grid;
    grid-template-columns: minmax(0, 1.76fr) repeat(2, minmax(0, 1fr));
    gap: 9px;
    align-items: center;
    min-height: 46px;
    padding-block: 5px;
    border-top: 1px solid var(--line);
    text-align: right;
    overflow-wrap: anywhere;
  }
  .line:not(.head):hover {
    background: var(--hover);
  }
  .line span:first-child {
    text-align: left;
  }
  .head {
    font-size: 14px;
    color: var(--soft);
    min-height: 41px;
    font-weight: 570;
  }
  .head:not(.heading + .head) {
    margin-top: 9px;
  }
  .double {
    grid-column: span 2;
  }
  strong {
    font-weight: 640;
    padding-right: 7px;
  }
  @container (max-width:930px) {
    section {
      padding-inline: 14px;
    }
    .heading {
      margin-inline: -14px;
      padding-inline: 14px;
    }
    h3 {
      font-size: 17px;
    }
    .line {
      font-size: 14px;
      gap: 6px;
    }
    .power {
      font-size: 18px;
    }
  }
  @container (max-width:770px) {
    .status-panels {
      grid-template-columns: 1fr;
      gap: 13px;
    }
    .heading {
      min-height: 64px;
    }
    .line {
      font-size: 14px;
    }
    strong {
      font-size: 13px;
      padding-right: 3px;
    }
  }
  @container (max-width:350px) {
    .mascot {
      display: none;
    }
    .line {
      font-size: 13px;
      gap: 4px;
    }
    .power {
      font-size: 16px;
    }
    .head,
    small {
      font-size: 12px;
    }
  }
</style>
