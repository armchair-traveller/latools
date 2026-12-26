<script lang="ts">
	import { Tabs } from 'bits-ui';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import Minimize2 from '@lucide/svelte/icons/minimize-2';
	import Info from '@lucide/svelte/icons/info';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Coins from '@lucide/svelte/icons/coins';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import type { DungeonEarningsEstimate, DungeonEarningsRewardRow } from '#lib/types.ts';
	import { amount, quantity, routeLabel, sourceLabel } from './display';

	let {
		tab = $bindable(),
		basis = $bindable(),
		calculation,
		feeRate,
		expanded,
		toggleExpanded,
		provisionalPrice,
		provisionalLocks
	}: {
		tab: string;
		basis: string;
		calculation: DungeonEarningsEstimate;
		feeRate: number;
		expanded: boolean;
		toggleExpanded: () => void;
		provisionalPrice: boolean;
		provisionalLocks: boolean;
	} = $props();

	let hourly = $derived(basis === 'hour');
	let unit = $derived(hourly ? 'h' : 'clear');
	let totals = $derived(calculation.perHour);
	let sources = $derived([
		{ name: 'Market sales', direct: totals.marketGrossEly, service: totals.serviceFirstMarketGrossEly },
		{
			name: 'Market fee · ' + quantity(feeRate * 100) + '%',
			direct: -totals.marketFeeEly,
			service: -totals.serviceFirstMarketFeeEly
		},
		...(totals.marketConversionCostEly || totals.serviceFirstMarketConversionCostEly
			? [
					{
						name: 'Conversion costs',
						direct: -totals.marketConversionCostEly,
						service: -totals.serviceFirstMarketConversionCostEly
					}
				]
			: []),
		{ name: 'Buffs', direct: deduction(totals.buffCostEly), service: deduction(totals.buffCostEly) },
		{ name: 'Service net', direct: undefined, service: totals.potentialServiceContributionEly }
	]);

	function deduction(value: number | null) {
		return value ? -value : value;
	}

	function rewardAmounts(row: DungeonEarningsRewardRow) {
		if (row.route !== 'market') return { direct: undefined, service: undefined };
		return {
			direct: hourly ? row.netPerHourEly : row.netPerClearEly,
			service: hourly ? row.serviceFirstNetPerHourEly : row.serviceFirstNetPerClearEly
		};
	}
</script>

{#snippet money(value: number | null | undefined, withUnit = false, signed = false)}
	{#if value === undefined}
		—
	{:else if value === null}
		<span class="pending">Pending</span>
	{:else}
		<span class="money" title={quantity(value) + ' Ely'}
			>{signed && value > 0 ? '+' : ''}{amount(value)}{withUnit ? ' Ely' : ''}</span
		>
	{/if}
{/snippet}

{#snippet rewardInfo(row: DungeonEarningsRewardRow)}
	{#if row.bonusRate > 0}
		<small>Base {quantity(row.baseExpectedPerClear)} · +{quantity(row.bonusRate * 100)}%</small>
	{/if}
	{#if row.missingMechanicIds.length}<small class="pending">Mechanics pending</small>{/if}
	{#if row.missingPriceIds.length}<small class="pending">Price pending</small>{/if}
	{#if row.route === 'market' && row.conversionCostPerUnitEly > 0}
		<small>Conversion · {amount(row.conversionCostPerUnitEly)} Ely per unit</small>
	{/if}
{/snippet}

{#snippet provision()}
	{#if provisionalPrice || provisionalLocks}
		<p class="notice">
			<Info size={17} />
			<span
				>{provisionalPrice ? 'Service prices are provisional. ' : ''}{provisionalLocks
					? 'Customer Seal Lock counts are provisional.'
					: ''}</span
			>
		</p>
	{/if}
{/snippet}

<section class={['audit', { expanded }]} aria-label="Earnings breakdown">
	<Tabs.Root bind:value={tab} loop>
		<div class="bar">
			<Tabs.List aria-label="Earnings details">
				<Tabs.Trigger value="hourly">Hourly<span class="long-label">&nbsp;breakdown</span></Tabs.Trigger>
				<Tabs.Trigger value="rewards">Rewards</Tabs.Trigger>
				<Tabs.Trigger value="services">Services</Tabs.Trigger>
				<Tabs.Trigger value="buffs">Buff costs</Tabs.Trigger>
			</Tabs.List>
			<button
				class="expand"
				title={expanded ? 'Collapse breakdown' : 'Expand breakdown'}
				aria-label={expanded ? 'Collapse breakdown' : 'Expand breakdown'}
				aria-expanded={expanded}
				onclick={toggleExpanded}
			>
				{#if expanded}<Minimize2 size={17} />{:else}<Maximize2 size={17} />{/if}
			</button>
		</div>

		<Tabs.Content value="hourly">
			<table class="by-hour">
				<caption class="sr-only">Estimated earnings and costs in Ely per hour</caption>
				<thead>
					<tr
						><th scope="col">Source</th><th scope="col">Direct market</th><th scope="col"
							>Service-first</th
						></tr
					>
				</thead>
				<tbody>
					{#each sources as source (source.name)}
						<tr>
							<th scope="row">{source.name}</th>
							<td>{@render money(source.direct)}</td>
							<td>{@render money(source.service, false, source.direct === undefined)}</td>
						</tr>
					{/each}
				</tbody>
				<tfoot>
					<tr
						><th scope="row">Net Ely / h</th><td>{@render money(totals.directNetEly)}</td><td
							>{@render money(totals.potentialNetEly)}</td
						></tr
					>
				</tfoot>
			</table>
			{@render provision()}
		</Tabs.Content>

		<Tabs.Content value="rewards">
			<div class="heading">
				<h2>Expected rewards</h2>
				<span class="unit"><Coins size={16} /> Net Ely</span>
				<ToggleGroup.Root
					type="single"
					spacing={1}
					bind:value={
						() => basis,
						(value) => {
							if (value) basis = value;
						}
					}
					aria-label="Net reward value"
				>
					<ToggleGroup.Item value="clear">Per clear</ToggleGroup.Item>
					<ToggleGroup.Item value="hour">Per hour</ToggleGroup.Item>
				</ToggleGroup.Root>
			</div>

			<table class="rewards">
				<caption class="sr-only"
					>Reward quantities per clear and net Ely per {hourly ? 'hour' : 'clear'}</caption
				>
				<thead
					><tr>
						<th scope="col">Reward</th><th scope="col">Route</th>
						<th scope="col">Per clear</th><th scope="col">Used for services</th><th scope="col"
							>Left over</th
						>
						<th scope="col">Unit price</th><th scope="col">Direct net&nbsp;/&nbsp;{unit}</th><th
							scope="col">Service-first net&nbsp;/&nbsp;{unit}</th
						>
					</tr></thead
				>
				<tbody>
					{#each calculation.rewardRows as row (row.itemId)}
						{const values = $derived(rewardAmounts(row))}
						<tr>
							<th scope="row">
								{#if row.icon}<img src={row.icon} alt="" />{/if}
								{row.name}
								{@render rewardInfo(row)}
							</th>
							<td
								><span class={['route', { market: row.route === 'market' }]}>{routeLabel(row.route)}</span
								></td
							>
							<td>{quantity(row.effectiveExpectedPerClear)}</td>
							<td>{quantity(row.allocatedToServicesPerClear)}</td>
							<td>{quantity(row.remainingAfterServicesPerClear)}</td>
							<td>
								{#if row.route === 'market'}
									{@render money(row.unitPriceEly)}
									<small>{sourceLabel(row.priceSource)}</small>
								{:else}—{/if}
							</td>
							<td>{@render money(values.direct)}</td>
							<td class={{ highlight: row.route === 'market' }}>{@render money(values.service)}</td>
						</tr>
					{/each}
				</tbody>
			</table>

			<div class="narrow-rewards">
				{#each calculation.rewardRows as row (row.itemId)}
					{const values = $derived(rewardAmounts(row))}
					<details
						open={row.route === 'market' &&
							calculation.rewardRows.filter((r) => r.route === 'market').length === 1}
					>
						<summary>
							<span>
								{#if row.icon}<img src={row.icon} alt="" />{/if}
								{row.name}
								<small
									>{routeLabel(row.route)} · {quantity(row.effectiveExpectedPerClear)} per clear</small
								>
								{@render rewardInfo(row)}
							</span>
							<ChevronRight size={16} />
						</summary>
						<dl>
							<div>
								<dt>Used for services</dt>
								<dd>{quantity(row.allocatedToServicesPerClear)}</dd>
							</div>
							<div>
								<dt>Left over</dt>
								<dd>{quantity(row.remainingAfterServicesPerClear)}</dd>
							</div>
							{#if row.route === 'market'}
								<div>
									<dt>Unit price · {sourceLabel(row.priceSource)}</dt>
									<dd>{@render money(row.unitPriceEly, true)}</dd>
								</div>
							{/if}
							<div>
								<dt>Direct net / {unit}</dt>
								<dd>{@render money(values.direct, true)}</dd>
							</div>
							<div>
								<dt>Service-first net / {unit}</dt>
								<dd>{@render money(values.service, true)}</dd>
							</div>
						</dl>
					</details>
				{/each}
			</div>
			<p class="notice">
				<Info size={17} />
				<span
					>{calculation.difficulty === 'D5' ? 'D5 averages include the material bonus. ' : ''}Service
					materials are allocated before selling the remainder.</span
				>
			</p>
		</Tabs.Content>

		<Tabs.Content value="services">
			<div class="heading"><h2>Potential service-first strategy</h2></div>
			<p class="context">
				Each path uses only the materials left by earlier upgrades. Counts are averages over many clears.
			</p>
			{#each calculation.serviceStrategyRows as path (path.strategyId)}
				<details class="service" open>
					<summary>
						<span
							>{path.name}<small
								>{path.status === 'confirmed' ? 'Confirmed' : 'Provisional'} · {quantity(
									path.servicesPerClear
								)} services per clear</small
							></span
						>
						<span class="result">{@render money(path.netPerHourEly)} Ely/h</span>
						<ChevronRight size={16} />
					</summary>
					<div class="service-info">
						<div>
							<p>Per service</p>
							<dl>
								<div>
									<dt>Customer pays · {sourceLabel(path.priceSource)}</dt>
									<dd>{@render money(path.customerPricePerServiceEly, true)}</dd>
								</div>
								<div>
									<dt>Provider cost</dt>
									<dd>{@render money(path.providerElyCostPerServiceEly, true)}</dd>
								</div>
							</dl>
							{#if path.customerSuppliedEquipment || path.customerSuppliedSealLocks > 0}
								<small>
									Customer supplies {path.customerSuppliedEquipment ? 'equipment' : ''}
									{#if path.customerSuppliedSealLocks > 0}
										{path.customerSuppliedEquipment ? ' and ' : ''}{path.customerSuppliedSealLocks} Seal Locks
										(provisional).
									{/if}
								</small>
							{/if}
						</div>
						<div>
							<p>Materials per clear</p>
							<dl>
								{#each path.inputs as input (input.itemId)}
									<div>
										<dt>{input.name}</dt>
										<dd>
											{quantity(input.consumedPerClear)} used · {quantity(input.remainingAfterPerClear)} left
										</dd>
									</div>
								{/each}
							</dl>
						</div>
					</div>
				</details>
			{:else}
				<p class="context">No service paths for this difficulty.</p>
			{/each}
			<dl class="totals">
				<div>
					<dt>Customer payments / h</dt>
					<dd>{@render money(totals.serviceGrossEly, true)}</dd>
				</div>
				<div>
					<dt>Provider upgrade costs / h</dt>
					<dd>{@render money(deduction(totals.serviceProviderCostEly), true)}</dd>
				</div>
				<div>
					<dt>Service strategy net / h</dt>
					<dd>{@render money(totals.potentialServiceContributionEly, true)}</dd>
				</div>
				<div>
					<dt>Market remainder / h</dt>
					<dd>{@render money(totals.serviceFirstMarketNetBeforeBuffsEly, true)}</dd>
				</div>
			</dl>
			{@render provision()}
		</Tabs.Content>

		<Tabs.Content value="buffs">
			<div class="heading">
				<h2>Buff costs</h2>
				<span class="result">{@render money(totals.buffCostEly)} Ely/h</span>
			</div>
			{#each calculation.buffRows as buff (buff.buffId)}
				<details>
					<summary>
						{#if buff.icon}<img src={buff.icon} alt="" />{/if}
						<span
							>{buff.name}<small
								>{!buff.priceEditable ? 'Fixed' : sourceLabel(buff.priceSource)} · {quantity(
									buff.durationSeconds / 60
								)} min</small
							></span
						>
						<span class="result">{@render money(buff.costPerHourEly)} Ely/h</span>
						<ChevronRight size={16} />
					</summary>
					<dl>
						<div>
							<dt>Consumables / use</dt>
							<dd>{quantity(buff.consumablesPerActivation)}</dd>
						</div>
						<div>
							<dt>Unit cost</dt>
							<dd>{@render money(buff.unitPriceEly, true)}</dd>
						</div>
						{#if buff.alternativePriceItemId}
							<div>
								<dt>Direct price</dt>
								<dd>{@render money(buff.directUnitPriceEly, true)}</dd>
							</div>
							<div>
								<dt>{buff.alternativePriceQuantity} Premium Syrups</dt>
								<dd>{@render money(buff.alternativeCostEly, true)}</dd>
							</div>
						{/if}
					</dl>
					<p class="context">{buff.description}</p>
				</details>
			{/each}
			<p class="notice">
				<Info size={17} />Costs reflect buff duration. Essential buffs are always included.
			</p>
		</Tabs.Content>
	</Tabs.Root>
</section>

<style>
	.audit {
		container-type: inline-size;
		padding: 0 23px 23px;
		background: var(--ui);
		border: 1px solid var(--panel-stroke);
		border-radius: 17px;
		min-width: 0;
	}
	.bar,
	.bar :global([role='tablist']),
	.bar :global([role='tab']),
	.heading,
	.unit,
	.notice,
	summary,
	dl div,
	.expand {
		display: flex;
		align-items: center;
	}
	.bar {
		min-height: 59px;
		border-bottom: 1px solid var(--panel-stroke);
		gap: 10px;
	}
	.bar :global([role='tablist']) {
		align-self: stretch;
		gap: 26px;
		font-size: 0.9375rem;
		color: var(--soft);
	}
	.bar :global([role='tab']) {
		height: 100%;
		padding: 11px 0;
		border-block: 2px solid transparent;
		white-space: nowrap;
	}
	.bar :global([role='tab']:hover) {
		color: var(--ink);
	}
	.bar :global([role='tab'][aria-selected='true']) {
		font-weight: 650;
		color: var(--lit);
		border-bottom-color: currentColor;
	}
	.expand {
		margin-left: auto;
		padding: 8px;
		margin-right: -8px;
		border-radius: 8px;
		color: var(--soft);
	}
	.expand:hover {
		color: var(--ink);
		background: var(--hover);
	}
	table {
		width: 100%;
		font-size: 0.9375rem;
		text-align: right;
		line-height: 1.4;
	}
	th,
	td {
		padding: 8px 0 8px 10px;
		font-weight: inherit;
		border-bottom: 1px solid var(--line);
		overflow-wrap: anywhere;
	}
	th:first-child {
		text-align: left;
		padding-left: 0;
	}
	thead {
		font-weight: 500;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.by-hour {
		table-layout: fixed;
	}
	.by-hour th:first-child {
		width: 39%;
	}
	.by-hour tr {
		height: 55px;
	}
	.by-hour tfoot tr {
		height: 65px;
		font-size: 1.1875rem;
		font-weight: 700;
	}
	tfoot td,
	tfoot th {
		border-bottom: 0;
	}
	tfoot td {
		color: var(--lit);
	}
	tfoot td:last-child,
	.highlight,
	.result,
	dd {
		color: var(--ice);
	}
	.notice {
		padding: 12px 15px;
		color: color-mix(in srgb, var(--soft), var(--ink) 20%);
		background: color-mix(in srgb, var(--ui), var(--subtle) 75%);
		font-size: 0.875rem;
		border-radius: 9px;
		gap: 9px;
		margin-top: 12px;
		text-wrap: pretty;
	}
	.notice :global(svg),
	summary :global(svg) {
		flex: none;
	}
	.pending {
		color: var(--warm);
	}
	.heading {
		gap: 20px;
		justify-content: space-between;
		padding: 22px 0 19px;
		flex-wrap: wrap;
	}
	h2 {
		font-size: 1.1875rem;
		line-height: 1.15;
		letter-spacing: -0.035em;
		font-weight: 670;
	}
	.unit {
		gap: 10px;
		font-size: 0.875rem;
		color: var(--soft);
		margin-left: auto;
	}
	.heading :global([data-slot='toggle-group']) {
		padding: 4px;
		border-radius: 9px;
		background: var(--field);
		color: var(--soft);
	}
	.heading :global([data-slot='toggle-group-item']) {
		font-size: 0.875rem;
		letter-spacing: -0.01em;
		padding: 5px 12px;
		min-height: 30px;
		height: auto;
		border-radius: 6px;
	}
	.heading :global([data-state='on']) {
		background: var(--shade);
		color: var(--ink);
		font-weight: 610;
	}
	.rewards {
		table-layout: fixed;
	}
	.rewards th:first-child {
		width: 24%;
	}
	.rewards th:nth-child(2),
	.rewards td:nth-child(2) {
		text-align: left;
		width: 10%;
	}
	.rewards th:nth-child(3),
	.rewards th:nth-child(5) {
		width: 8%;
	}
	.rewards th:nth-child(4) {
		width: 11%;
	}
	.rewards th:nth-child(6) {
		width: 12%;
	}
	.rewards td,
	.rewards th {
		height: 76px;
		padding-inline: 9px;
	}
	.rewards thead th {
		height: 60px;
		background: color-mix(in srgb, var(--field) 65%, var(--ui));
		color: var(--soft);
	}
	.rewards thead th:first-child {
		border-radius: 8px 0 0 8px;
	}
	.rewards thead th:last-child {
		border-radius: 0 8px 8px 0;
	}
	.route {
		background: var(--shade);
		color: var(--lit);
		font-size: 0.8125rem;
		font-weight: 570;
		border-radius: 6px;
		padding: 4px 9px;
		display: inline-block;
	}
	.market {
		background: color-mix(in srgb, var(--ice) 15%, var(--ui));
		color: var(--ice);
	}
	.narrow-rewards {
		display: none;
	}
	.context {
		color: var(--soft);
		font-size: 0.875rem;
		margin-bottom: 16px;
	}
	details {
		border-top: 1px solid var(--line);
	}
	.expanded .notice {
		margin-top: 20px;
	}
	summary {
		cursor: pointer;
		justify-content: space-between;
		font-size: 0.9375rem;
		font-weight: 650;
		padding: 12px 0;
		gap: 12px;
		border-radius: 6px;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover {
		color: var(--lit);
	}
	summary :global(svg) {
		transition: transform 0.15s;
	}
	details[open] summary :global(svg) {
		transform: rotate(-90deg);
	}
	small {
		display: block;
		margin-top: 5px;
		color: var(--soft);
		font-size: 0.8125rem;
		font-weight: 490;
	}
	img {
		height: 28px;
		width: 28px;
		image-rendering: pixelated;
		flex: none;
	}
	dl {
		padding: 9px 12px;
		background: var(--field);
		border-radius: 9px;
		font-size: 0.875rem;
		margin-bottom: 12px;
		line-height: 1.72;
	}
	dl div {
		align-items: baseline;
		justify-content: space-between;
		gap: 2px 8px;
		flex-wrap: wrap;
	}
	dd {
		text-align: right;
		margin-left: auto;
		font-weight: 540;
	}
	.result {
		margin-left: auto;
		flex: none;
		font-size: 0.9375rem;
		font-weight: 620;
		white-space: nowrap;
	}
	.service-info {
		display: grid;
		grid-template-columns: 1fr 1.2fr;
		gap: 20px;
		margin-bottom: 12px;
	}
	.service-info p {
		font-size: 0.875rem;
		margin-bottom: 8px;
		color: var(--soft);
	}
	.service-info small {
		margin: -4px 0 8px;
	}
	.totals {
		margin-top: 14px;
	}
	@media (max-height: 850px) and (min-width: 761px) {
		.bar {
			min-height: 52px;
		}
		.bar :global([role='tablist']) {
			font-size: 0.875rem;
			gap: 20px;
		}
		.by-hour tr,
		.by-hour tfoot tr {
			height: 46px;
		}
		.rewards td,
		.rewards th {
			height: 66px;
		}
		.rewards thead th {
			height: 56px;
		}
		.heading {
			padding-block: 14px;
		}
	}
	@container (max-width: 895px) {
		.rewards {
			display: none;
		}
		.narrow-rewards {
			display: block;
		}
		.service-info {
			grid-template-columns: 1fr;
			gap: 5px;
		}
	}
	@container (max-width: 555px) {
		.bar :global([role='tablist']) {
			gap: 16px;
			font-size: 0.875rem;
		}
		.long-label {
			display: none;
		}
	}
	@container (max-width: 455px) {
		.bar {
			min-height: 44px;
			gap: 3px;
			padding-bottom: 2px;
		}
		.bar :global([role='tablist']) {
			font-size: 0.8125rem;
			gap: 6px;
			justify-content: space-between;
			flex: 1;
		}
		.by-hour,
		.by-hour thead {
			font-size: 0.8125rem;
		}
		.by-hour tr,
		.by-hour tfoot tr {
			height: 44px;
		}
		.by-hour tfoot tr {
			font-size: 1rem;
		}
		.by-hour th:first-child {
			width: 38%;
		}
		.by-hour th,
		.by-hour td {
			padding-left: 3px;
		}
		.by-hour th:first-child {
			padding-left: 0;
		}
		.heading {
			padding: 13px 0;
			gap: 6px;
		}
		.heading :global([data-slot='toggle-group']) {
			padding: 3px;
		}
		.heading :global([data-slot='toggle-group-item']) {
			font-size: 0.75rem;
			padding: 4px 6px;
		}
		h2 {
			font-size: 1rem;
		}
		.unit {
			display: none;
		}
		.notice,
		.expanded .notice {
			font-size: 0.8125rem;
			padding: 11px;
			margin-top: 6px;
		}
		summary {
			gap: 6px;
			padding: 10px 0;
		}
		.result {
			font-size: 0.875rem;
		}
	}
	@container (max-width: 305px) {
		.bar :global([role='tablist']) {
			flex-wrap: wrap;
			font-size: 0.75rem;
		}
		.expand {
			padding-inline: 5px;
			margin-right: -5px;
		}
		.by-hour tfoot tr {
			font-size: 0.875rem;
		}
	}
	@media (max-width: 760px) {
		.audit {
			padding: 14px 16px 16px;
			border-radius: 14px;
		}
	}
</style>
