<script lang="ts">
	import { Tabs } from 'bits-ui';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Check from '@lucide/svelte/icons/check';
	import Sliders from '@lucide/svelte/icons/sliders-horizontal';
	import type { DungeonEarningsEstimate, DungeonEarningsRewardProfileEntry } from '#lib/types.ts';
	import { amount, quantity, sourceLabel, formatDate } from './display';
	import { quoteToMatchAuction } from '#lib/dungeon-earnings.js';
	import { parseYield } from './prices.js';

	let {
		calculation,
		timed,
		hourly,
		feeRate,
		marketDate,
		provisional,
		custom,
		showPrices,
		selectedYields,
		rewards,
		updateYield,
		resetYields
	}: {
		calculation: DungeonEarningsEstimate;
		timed: boolean;
		hourly: boolean;
		feeRate: number;
		marketDate?: string | null;
		provisional: boolean;
		custom: boolean;
		showPrices: (quote?: boolean) => void;
		selectedYields: Record<string, string>;
		rewards: DungeonEarningsRewardProfileEntry[];
		updateYield: (id: string, raw: string) => void;
		resetYields: () => void;
	} = $props();

	let tab = $state('drops');
	let editing = $state(false);
	let drafts = $state<Record<string, string>>({});
	let invalid = $derived(Object.values(drafts).some((v) => v.trim() && parseYield(v) === null));
	let services = $derived(calculation.serviceStrategyRows);
	let missingQuotes = $derived(services.some((r) => r.missingPriceIds.length));
	let unit = $derived(hourly ? 'h' : 'clear');
	let scale = $derived(hourly ? calculation.clearsPerHour : 1);
	let h = $derived(calculation.perHour);
	let c = $derived(calculation.perClear);
	let deductions = $derived(
		timed && h.buffCostEly !== null ? h.buffCostEly / calculation.clearsPerHour : 0
	);
	let comparison = $derived([
		['Market sales', c.marketGrossEly, c.serviceFirstMarketGrossEly],
		['Auction fee · ' + quantity(feeRate * 100) + '%', -c.marketFeeEly, -c.serviceFirstMarketFeeEly],
		...(c.marketConversionCostEly
			? [['Conversion', -c.marketConversionCostEly, -c.serviceFirstMarketConversionCostEly]]
			: []),
		...(services.length
			? [
					['Customer payments', 0, c.serviceGrossEly],
					['Upgrade fees', 0, -c.serviceProviderCostEly]
				]
			: []),
		...(timed ? [['Buffs', -deductions, -deductions]] : [])
	] as [string, number, number][]);
	let nova = $derived(calculation.dungeonId === 'amaranth-nova');

	function editDrops() {
		if (editing) {
			if (invalid) return;
			for (const { itemId } of rewards) updateYield(itemId, drafts[itemId] ?? '');
		} else drafts = { ...selectedYields };
		editing = !editing;
	}
</script>

{#snippet money(value: number | null)}
	{#if value === null}—{:else}<span title={quantity(value) + ' Ely'}>{amount(value)}</span>{/if}
{/snippet}

<section class="audit" aria-label="Earnings breakdown">
	<Tabs.Root bind:value={tab} loop>
		<div class="bar">
			<Tabs.List aria-label="Earnings details">
				<Tabs.Trigger value="drops">Drops</Tabs.Trigger>
				<Tabs.Trigger value="earnings">Breakdown</Tabs.Trigger>
				{#if services.length}<Tabs.Trigger value="services">Services</Tabs.Trigger>{/if}
				<Tabs.Trigger value="buffs">Buff costs</Tabs.Trigger>
			</Tabs.List>
			{#if tab === 'drops'}
				<Button
					size="sm"
					aria-label={editing ? 'Apply' : 'Edit drops'}
					title={editing ? 'Apply' : 'Edit drops'}
					variant={editing ? 'secondary' : 'ghost'}
					disabled={editing && invalid}
					onclick={editDrops}
				>
					{#if editing}<Check data-icon="inline-start" /><span>Apply</span>{:else}<Pencil
							data-icon="inline-start"
						/><span>Edit drops</span>{/if}
				</Button>
			{/if}
		</div>
		<Tabs.Content value="drops">
			{#if editing}
				<div class="edit-note">
					<span>Average per clear. Leave blank to use the default.</span>
					<Button
						variant="outline"
						size="sm"
						onclick={() => {
							drafts = {};
							resetYields();
							editing = false;
						}}>Reset drops</Button
					>
					<Button variant="ghost" size="sm" onclick={() => (editing = false)}>Cancel</Button>
				</div>
			{/if}
			<div class="columns">
				<span>Reward</span><span>Per clear</span><span>Sale / {unit}</span>
			</div>
			{#each calculation.rewardRows as row, i (row.itemId)}
				<div class="drop">
					<div class="item">
						{#if row.icon}<img src={row.icon} alt="" />{/if}
						<div>
							{row.name}
							<small>
								{#if row.route === 'market'}
									{row.conversionCostPerUnitEly ? 'Per material' : 'Auction'} · {@render money(
										row.unitPriceEly
									)} gross
								{:else}Upgrade material{/if}
							</small>
						</div>
					</div>
					{#if editing}
						{const bad = $derived(
							!!drafts[row.itemId]?.trim() && parseYield(drafts[row.itemId]) === null
						)}
						<Field.Field data-invalid={bad}>
							<Input
								type="text"
								aria-label={row.name + ' per clear'}
								aria-invalid={bad}
								inputmode="decimal"
								placeholder={String(rewards[i].yield.expectedPerClear)}
								bind:value={drafts[row.itemId]}
								onkeydown={(e) => {
									if (e.key === 'Enter') editDrops();
									if (e.key === 'Escape') editing = false;
								}}
							/>
						</Field.Field>
					{:else}
						<span class={{ changed: !!selectedYields[row.itemId] }}
							>{quantity(row.effectiveExpectedPerClear)}</span
						>
					{/if}
					<b
						>{#if row.route === 'market'}{@render money(
								hourly ? row.netPerHourEly : row.netPerClearEly
							)}{:else}—{/if}</b
					>
				</div>
			{/each}
			{#if editing && invalid}<p class="error" role="alert">
					Enter a nonnegative number for each drop.
				</p>{/if}
			<div class="sum">
				<span>Sales after fees</span><b>{@render money(c.marketNetEly * scale)} Ely/{unit}</b>
			</div>
			<p>
				{#if Object.keys(selectedYields).length}Using your saved drop averages for this run.
				{:else if nova}Estimated chest drops{calculation.difficulty === 'D5'
						? ' including two ore crystals'
						: ''}. Salvage, quests and extra chests excluded.
				{:else}Capped drop rate, including salvaged equipment. Extra chests excluded.{/if}
			</p>
		</Tabs.Content>

		<Tabs.Content value="earnings">
			<table>
				<thead
					><tr
						><th>Source · Ely/{unit}</th><th>Market</th>{#if services.length}<th>With services</th
							>{/if}</tr
					></thead
				>
				<tbody>
					{#each comparison as [label, direct, service] (label)}
						<tr
							><th>{label}</th><td>{@render money(direct * scale)}</td>
							{#if services.length}<td
									>{@render money(
										missingQuotes && label === 'Customer payments' ? null : service * scale
									)}</td
								>{/if}
						</tr>
					{/each}
				</tbody>
				<tfoot
					><tr
						><th>{timed ? 'Net earnings' : 'Before buffs'}</th><td
							>{@render money((c.marketNetEly - deductions) * scale)}</td
						>
						{#if services.length}<td
								>{@render money(
									missingQuotes ? null : (c.totalRewardProceedsEly - deductions) * scale
								)}</td
							>{/if}
					</tr></tfoot
				>
			</table>
			{#each calculation.rewardRows
				.filter((r) => r.route === 'market' && r.conversionCostPerUnitEly)
				.slice(0, 1) as sale (sale.itemId)}
				{#if sale.route === 'market' && sale.unitPriceEly !== null}
					<div class="sum">
						<span>Per 2,000-material coupon</span><b
							>{@render money(
								(sale.unitPriceEly * (1 - feeRate) - sale.conversionCostPerUnitEly) * 2000
							)} Ely</b
						>
					</div>
					<p>
						{@render money(sale.unitPriceEly * 2000)} listing − {@render money(
							sale.unitPriceEly * 2000 * feeRate
						)} auction fee − {@render money(sale.conversionCostPerUnitEly * 2000)} conversion. Each coupon
						uses one material type.
					</p>
				{/if}
			{/each}
			{#if services.length}<p>
					Services consume materials first. Remaining tradable items go to auction.
				</p>{/if}
		</Tabs.Content>

		{#if services.length}
			<Tabs.Content value="services">
				<p>Upgrades use drops in the order below. Quantities are averages over many clears.</p>
				{#each services as path (path.strategyId)}
					{const matchQuote = $derived(quoteToMatchAuction(path, calculation.rewardRows))}
					<details open>
						<summary
							>{path.name}
							<ChevronDown size={15} />
							<b>
								{#if path.missingPriceIds.length}Quote needed
								{:else}{@render money(hourly ? path.netPerHourEly : path.netPerClearEly)} Ely/{unit}{/if}
							</b>
						</summary>
						{#if matchQuote !== null}
							<div class="sum"><span>Break-even payment per upgrade</span><b>{@render money(matchQuote)} Ely</b></div>
							<p>A higher payment earns more than selling the materials as coupons after fees.</p>
						{/if}
						<div class="pair">Customer pays <b>{@render money(path.customerPricePerServiceEly)}</b></div>
						<div class="pair">Upgrade fee <b>{amount(path.providerElyCostPerServiceEly)}</b></div>
						{#if path.servicesPerClear && path.servicesPerClear < 1}
							<div class="pair">Clears per upgrade <b>{quantity(1 / path.servicesPerClear)}</b></div>
						{:else}
							<div class="pair">Upgrades per clear <b>{quantity(path.servicesPerClear)}</b></div>
						{/if}
						<p>
							Buyer supplies gear and {path.customerSuppliedSealLocks} Seal Locks. {#if path.strategyId.startsWith('pleroma')}{path.note}{/if}
						</p>
						{#each path.inputs as input (input.itemId)}
							<div class="pair">
								<span>{input.name} × {quantity(input.quantityPerService)}</span>
								<span
									>{quantity(input.consumedPerClear)} used per clear · {quantity(
										input.remainingAfterPerClear
									)} left</span
								>
							</div>
						{/each}
					</details>
				{/each}
			</Tabs.Content>
		{/if}
		<Tabs.Content value="buffs">
			{#each calculation.buffRows as buff (buff.buffId)}
				<details>
					<summary
						><img src={buff.icon} alt="" /><span
							>{buff.name}<small
								>{quantity(buff.durationSeconds / 60)} min · {buff.priceEditable
									? sourceLabel(buff.priceSource)
									: 'Fixed'}</small
							></span
						>
						<ChevronDown size={15} /><b>{@render money(buff.costPerHourEly)} / h</b>
					</summary>
					<p>
						{buff.description}
						{quantity(buff.consumablesPerActivation)} × {@render money(buff.unitPriceEly)} Ely per use.
					</p>
					{#if buff.alternativePriceItemId}
						<p>
							Use the cheaper option between {@render money(buff.directUnitPriceEly)} direct and {@render money(
								buff.alternativeCostEly
							)} for {buff.alternativePriceQuantity} Premium Syrups.
						</p>
					{/if}
				</details>
			{/each}
			<div class="sum"><span>Total buffs</span><b>{@render money(h.buffCostEly)} Ely/h</b></div>
		</Tabs.Content>
	</Tabs.Root>

	<div class="prices">
		<div>
			{#if missingQuotes && nova && provisional && tab === 'drops'}
				<Badge variant="secondary">Preliminary</Badge> Nova prices
			{:else if missingQuotes}Enter a customer quote to compare upgrades.
			{:else if calculation.missingPriceIds.length}Missing prices. Unpriced income is excluded.
			{:else if provisional}<Badge variant="secondary">Preliminary</Badge>
				{nova ? 'Nova prices' : 'Service prices'}
			{:else if custom}Custom prices applied
			{:else if marketDate}Global prices · {formatDate(marketDate)}{:else}Global estimates{/if}
		</div>
		<Button size="sm" variant="outline" onclick={() => showPrices(tab === 'services')}
			><Sliders data-icon="inline-start" />Edit prices</Button
		>
	</div>
</section>

<style>
	.audit {
		border: 1px solid var(--panel-stroke);
		border-radius: 18px;
		background: var(--ui);
		container: audit / inline-size;
		--pad: clamp(15px, 3.7cqw, 26px);
		overflow: hidden;
	}
	.bar,
	.pair,
	.sum,
	.prices,
	.edit-note {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.bar,
	.prices {
		background: color-mix(in srgb, var(--subtle) 38%, var(--ui));
		padding-inline: var(--pad);
	}
	.bar {
		border-bottom: 1px solid var(--line);
		flex-wrap: wrap;
	}
	.bar :global([role='tablist']) {
		display: flex;
		gap: clamp(15px, 3.5cqw, 30px);
	}
	.bar :global([role='tab']) {
		font-weight: 620;
		font-size: 15px;
		line-height: 50px;
		color: var(--soft);
		border-bottom: 2px solid transparent;
		margin-bottom: -1px;
	}
	.bar :global([role='tab'][data-state='active']) {
		color: var(--lit);
		border-color: var(--lit);
	}
	.audit :global([role='tabpanel']) {
		padding: 5px var(--pad) 16px;
	}
	.columns,
	.drop {
		display: grid;
		align-items: center;
		grid-template-columns: minmax(0, 1fr) 85px minmax(86px, 18%);
		text-align: right;
		font-size: 14px;
		gap: 12px;
	}
	.columns {
		padding: 11px 0 8px;
		color: var(--soft);
		font-size: 13px;
	}
	.columns span:first-child,
	.item {
		text-align: left;
	}
	.drop {
		border-top: 1px solid var(--line);
		padding-block: 11px;
		min-height: 62px;
	}
	.drop b,
	.sum b,
	summary b,
	tfoot {
		color: var(--ice);
		font-weight: 680;
	}
	.drop > span,
	.drop > b {
		font-size: 16px;
	}
	.item,
	summary {
		display: flex;
		align-items: center;
		gap: 12px;
		font-weight: 610;
		font-size: 15px;
		line-height: 1.35;
	}
	img {
		width: 32px;
		height: 32px;
		flex: none;
	}
	small,
	p,
	.pair,
	.edit-note,
	.prices {
		color: var(--soft);
		font-size: 13px;
		line-height: 1.5;
		font-weight: 500;
	}
	small {
		display: block;
		margin-top: 2px;
	}
	.sum {
		background: var(--field);
		padding: 11px 13px;
		border-radius: 9px;
		font-size: 14px;
		margin-top: 5px;
	}
	.sum b {
		font-size: 16px;
	}
	p {
		margin-top: 11px;
	}
	.prices {
		padding-block: 12px;
		border-top: 1px solid var(--line);
	}
	.prices > div {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
	}
	.changed {
		color: var(--lit);
	}
	.edit-note {
		margin-top: 12px;
	}
	.error {
		color: var(--negative);
	}
	summary {
		list-style: none;
		cursor: pointer;
		padding: 13px 0;
		gap: 8px;
	}
	summary b {
		margin-left: auto;
		white-space: nowrap;
		font-size: 14px;
	}
	summary :global(svg) {
		flex: none;
	}
	details[open] summary :global(svg) {
		transform: rotate(180deg);
	}
	details[open] {
		padding-bottom: 12px;
	}
	details + details {
		border-top: 1px solid var(--line);
	}
	.pair {
		margin-top: 7px;
	}
	.pair span:last-child {
		text-align: right;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		text-align: right;
		font-size: 15px;
	}
	th,
	td {
		padding: 12px 0;
	}
	tr {
		border-bottom: 1px solid var(--line);
	}
	th:first-child {
		text-align: left;
	}
	thead th {
		color: var(--soft);
		font-size: 13px;
	}
	tbody th {
		font-weight: 510;
	}
	tfoot tr {
		border: 0;
	}
	@container audit (max-width:520px) {
		.bar {
			gap: 5px 14px;
			align-items: center;
		}
		.bar :global([role='tablist']) {
			gap: 14px;
		}
		.bar :global([role='tab']) {
			font-size: 13px;
			line-height: 44px;
		}
		.bar :global([data-slot='button']) {
			margin: 5px 0 5px auto;
		}
		.columns,
		.drop {
			grid-template-columns: 1fr 58px 65px;
			gap: 6px;
		}
		.columns {
			font-size: 11px;
		}
		.drop > span,
		.drop > b,
		.item,
		summary,
		.sum,
		.sum b,
		table {
			font-size: 13px;
		}
		img {
			width: 25px;
			height: 25px;
		}
		.item {
			gap: 7px;
		}
		small,
		p,
		.prices,
		.pair {
			font-size: 12px;
		}
		.edit-note {
			flex-wrap: wrap;
		}
		.prices {
			flex-wrap: wrap;
		}
	}
	@container audit (max-width:390px) {
		.bar :global([role='tablist']) {
			gap: 10px;
		}
		.bar :global([role='tab']) {
			font-size: 12px;
		}
		.bar :global([data-slot='button']) {
			padding: 0 4px;
		}
	}
	@container audit (max-width:435px) {
		.bar:has(:global([role='tab']:nth-child(4))) span {
			display: none;
		}
	}
	@container audit (max-width:325px) {
		.bar span {
			display: none;
		}
		.bar {
			gap: 6px;
			padding-inline: 10px;
		}
		.bar :global([role='tablist']) {
			gap: 8px;
		}
	}
</style>
