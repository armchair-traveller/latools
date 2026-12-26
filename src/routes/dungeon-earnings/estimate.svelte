<script lang="ts">
	import Timer from '@lucide/svelte/icons/timer';
	import Info from '@lucide/svelte/icons/info';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { DungeonEarningsEstimate } from '#lib/types.ts';
	import { amount, quantity } from './display';

	let {
		calculation,
		error,
		priceError,
		snapshotDate,
		provisionalPrice,
		provisionalLocks,
		showPrices,
		focusTime,
		showInfo
	}: {
		calculation: DungeonEarningsEstimate | null;
		error: string | null;
		priceError: boolean;
		snapshotDate: string;
		provisionalPrice: boolean;
		provisionalLocks: boolean;
		showPrices: () => void;
		focusTime: () => void;
		showInfo: () => void;
	} = $props();

	let totals = $derived(calculation?.perHour);
	let direct = $derived(totals?.directNetEly ?? null);
	let service = $derived(totals?.potentialNetEly ?? null);
	let serviceNet = $derived(totals?.potentialServiceContributionEly ?? 0);
	// A loss in either component can't be displayed as a stacked proportion.
	let showBars = $derived(
		direct !== null && service !== null && direct >= 0 && service >= serviceNet && serviceNet >= 0
	);
	let scale = $derived(Math.max(direct ?? 0, service ?? 0, 1));
</script>

<section class="results" aria-labelledby="net-heading">
	<div class="net">
		<div class="head">
			<h2 id="net-heading">Net Ely per hour</h2>
			{#if calculation}
				<span class="rate"><Timer size={16} /> {quantity(calculation.clearsPerHour)} clears/h</span>
			{/if}
		</div>
		<div aria-live="polite" aria-atomic="true">
			{#if direct !== null && service !== null}
				<div class="metrics">
					{@render metric('Direct market', direct, 0)}
					{@render metric('Potential service-first', service, serviceNet)}
				</div>
				{#if showBars}
					<div class="legend"><i></i>Market after costs <i></i>Service net</div>
				{:else}
					<p class="loss">
						{direct < 0 || service < 0
							? 'Negative values indicate a loss.'
							: 'One part of this strategy costs more than it earns.'}
					</p>
				{/if}
				{#if calculation?.isLowerBound}
					<p class="warning">Known lower bound · Missing income excluded</p>
				{:else if calculation?.overriddenPriceIds.length}
					<button class="custom" onclick={showPrices}>Custom prices <ChevronRight size={14} /></button>
				{:else}
					<span class="sr-only">Complete estimate</span>
				{/if}
			{:else if calculation?.estimateState === 'blocked'}
				<div class="empty">
					<b>Buff price required</b>
					<p>
						Known rewards before buffs · {amount(calculation.perHour.rewardProceedsBeforeBuffsEly)} Ely/h
					</p>
					<button onclick={showPrices}>Review prices</button>
				</div>
			{:else if error}
				<div class="empty">
					<b>Estimate unavailable</b>
					<p>{error}</p>
					{#if priceError}
						<button onclick={showPrices}>Review prices</button>
					{/if}
				</div>
			{:else}
				<div class="empty">
					<b>How long does one run take?</b>
					<p>
						Compare selling your drops with offering upgrade services. Your setup is saved on this device.
					</p>
					<button onclick={focusTime}>Add your clear time</button>
				</div>
			{/if}
		</div>
		<button class="caveat" onclick={showInfo}>
			<Info size={14} />
			<span
				>Global · {snapshotDate}{provisionalPrice
					? ' · Provisional service rates'
					: provisionalLocks
						? ' · Provisional seal counts'
						: ''}</span
			>
			<ChevronRight size={15} />
		</button>
		<img src="/art/priring_03.png" class="coinpet" alt="" />
	</div>
</section>

{#snippet metric(label: string, total: number, contribution: number)}
	<div class="metric">
		<span>{label}</span>
		<strong class={{ long: amount(total).length > 6 }} title={quantity(total) + ' Ely/h'}>
			{amount(total)} <small>Ely</small>
		</strong>
		{#if showBars}
			<div class="meter" aria-hidden="true">
				<i style:width={(100 * (total - contribution)) / scale + '%'}></i>
				<i style:width={(100 * contribution) / scale + '%'}></i>
			</div>
		{/if}
	</div>
{/snippet}

<style>
	.results {
		container: estimate / inline-size;
		min-width: 0;
	}
	.net {
		isolation: isolate;
		position: relative;
		padding: 23px;
		overflow: hidden;
		color: #faf9ff;
		border: 1px solid #494575;
		border-radius: 17px;
		background:
			radial-gradient(ellipse at 100% 40%, #58539a7a, transparent 64%),
			linear-gradient(120deg, #2f2850, #242143 48%, #242349);
	}
	.net::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background:
			linear-gradient(90deg, #252046 0%, #25204418 70%),
			url(/art/starfall.webp) 0 3%/210% auto no-repeat;
		mix-blend-mode: screen;
		opacity: 0.22;
	}
	.coinpet {
		position: absolute;
		right: 14px;
		top: 1px;
		height: 92%;
		max-width: 25%;
		object-fit: contain;
		z-index: -1;
		filter: drop-shadow(0 5px 13px #120f3670);
	}
	.head,
	.rate,
	.legend,
	.custom,
	.caveat {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.head {
		gap: 21px;
		flex-wrap: wrap;
	}
	h2 {
		font-size: 1.1875rem;
		line-height: 1.15;
		font-weight: 670;
		letter-spacing: -0.035em;
	}
	.rate {
		color: #d3cdec;
		font-size: 0.875rem;
	}
	.metrics {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		width: 76%;
		gap: 23px;
		color: #d8d9f1;
		font-size: 0.9375rem;
		margin: 22px 0 15px;
	}
	.metric {
		display: flex;
		flex-direction: column;
		justify-content: end;
		container-type: inline-size;
	}
	strong {
		display: block;
		font-size: min(2.875rem, 22cqi);
		font-weight: 680;
		line-height: 1.18;
		letter-spacing: -0.055em;
		color: white;
		margin: 2px 0 12px;
		white-space: nowrap;
	}
	strong.long {
		font-size: min(2.875rem, 18.5cqi);
	}
	small {
		font-size: 0.45em;
		letter-spacing: -0.02em;
		font-weight: 560;
		color: #d3cdec;
	}
	.meter {
		display: flex;
		background: #514c75;
		height: 7px;
		border-radius: 6px;
		overflow: hidden;
	}
	.meter i {
		transition: width 0.2s ease-out;
	}
	.meter i + i {
		box-shadow: inset 3px 0 #30294f;
	}
	.legend,
	.loss,
	.warning,
	.custom {
		font-size: 0.8125rem;
		color: #c6cbe6;
		gap: 7px;
	}
	.legend i {
		border-radius: 3px;
		width: 9px;
		height: 9px;
	}
	i {
		background: #b59aff;
	}
	i + i {
		background: #69e4d3;
	}
	.legend i + i {
		margin-left: 10px;
	}
	.custom,
	.warning {
		margin-top: 0.5rem;
		color: #fbe0a1;
	}
	.custom:hover,
	.caveat:hover {
		color: white;
		text-decoration: underline;
	}
	.empty {
		margin-top: 18px;
		max-width: 72%;
	}
	.empty b {
		font-size: 1.0625rem;
		font-weight: 650;
	}
	.empty p {
		color: #d9d8f0;
		font-size: 0.9375rem;
		margin: 6px 0;
		text-wrap: pretty;
	}
	.empty button {
		color: #281b49;
		background: #cebbff;
		margin-top: 8px;
		padding: 8px 14px;
		border-radius: 9px;
		font-size: 0.875rem;
		font-weight: 650;
	}
	.empty button:hover {
		background: #e0d6ff;
	}
	.caveat {
		display: none;
		width: 100%;
		font-size: 0.75rem;
		color: #ddd8fc;
		text-align: left;
		margin: 8px 0 -3px;
		min-height: 22px;
	}
	.caveat span {
		margin-right: auto;
	}
	.caveat :global(svg) {
		flex: none;
	}
	@media (max-height: 850px) and (min-width: 761px) {
		.net {
			padding: 18px;
		}
		.metrics {
			margin: 14px 0;
		}
		strong {
			font-size: min(2.4375rem, 22cqi);
		}
	}
	@container estimate (max-width: 570px) {
		.net {
			padding: 17px;
		}
		.metrics {
			gap: 14px;
			width: 81%;
			font-size: 0.875rem;
		}
		.coinpet {
			right: 5px;
			max-width: 20%;
		}
	}
	@container estimate (max-width: 485px) {
		.net {
			padding: 14px 16px 11px;
			border-radius: 14px;
		}
		.head {
			gap: 6px 14px;
			padding-right: 47px;
		}
		h2 {
			font-size: 1.0625rem;
		}
		.rate {
			font-size: 0.8125rem;
		}
		.coinpet {
			height: 74px;
			width: 57px;
			top: -11px;
			right: 7px;
		}
		.metrics {
			margin: 13px 0 9px;
			width: 100%;
			font-size: 0.8125rem;
			gap: 13px;
		}
		strong {
			font-size: min(1.9375rem, 21.5cqi);
			margin: 2px 0 7px;
		}
		strong.long {
			font-size: min(1.9375rem, 18.5cqi);
		}
		.legend {
			font-size: 0.75rem;
		}
		.meter {
			height: 6px;
		}
		.empty {
			max-width: 100%;
		}
		.empty p {
			font-size: 0.875rem;
		}
	}
	@container estimate (max-width: 340px) {
		.coinpet {
			width: 38px;
			right: 3px;
			top: -15px;
		}
		.head {
			gap: 5px 8px;
			padding-right: 28px;
		}
		.net {
			padding-inline: 12px;
		}
		.metrics {
			gap: 6px;
			font-size: 0.75rem;
		}
		.rate {
			font-size: 0.75rem;
			gap: 2px;
		}
		.caveat {
			gap: 4px;
		}
	}
	@media (max-width: 760px) {
		.results {
			order: -1;
		}
		.caveat {
			display: flex;
		}
	}
</style>
