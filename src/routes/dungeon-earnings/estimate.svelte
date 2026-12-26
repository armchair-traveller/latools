<script lang="ts">
	import Coins from '@lucide/svelte/icons/coins';
	import Clock from '@lucide/svelte/icons/clock-3';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import type { DungeonEarningsEstimate } from '#lib/types.ts';
	import { amount, quantity } from './display';

	let {
		calculation,
		hourly = $bindable(),
		timed,
		dungeon,
		provisional,
		focusTime,
		showPrices
	}: {
		calculation: DungeonEarningsEstimate;
		hourly: boolean;
		timed: boolean;
		dungeon: string;
		provisional: boolean;
		focusTime: () => void;
		showPrices: (quote?: boolean) => void;
	} = $props();

	let h = $derived(calculation.perHour);
	let c = $derived(calculation.perClear);
	let byHour = $derived(timed && hourly);
	let scale = $derived(byHour ? calculation.clearsPerHour : 1);
	let service = $derived(calculation.serviceStrategyRows.length > 0);
	let needsQuote = $derived(calculation.serviceStrategyRows.some((row) => row.missingPriceIds.length));
	let direct = $derived(timed ? h.directNetEly : c.marketNetEly);
	let alternative = $derived(timed ? h.potentialNetEly : c.totalRewardProceedsEly);
	let divisor = $derived(timed && !byHour ? calculation.clearsPerHour : 1);
	let noMarket = $derived(!calculation.rewardRows.some((r) => r.route === 'market'));
</script>

<section class="estimate" aria-label="Estimated earnings">
	<div class="feature">
		<img alt="" src="/art/priring_03.png" />
		<div class="heading">
			<span><Coins size={18} /> {dungeon} · {calculation.difficulty}</span>
			{#if timed}
				<ToggleGroup.Root
					type="single"
					size="sm"
					spacing={1}
					aria-label="Earnings period"
					bind:value={
						() => (hourly ? 'hour' : 'clear'),
						(v) => {
							if (v) hourly = v === 'hour';
						}
					}
				>
					<ToggleGroup.Item value="clear">Per clear</ToggleGroup.Item>
					<ToggleGroup.Item value="hour">Per hour</ToggleGroup.Item>
				</ToggleGroup.Root>
			{/if}
		</div>
		<div class="totals" aria-live="polite" aria-atomic="true">
			<div>
				<span>{timed ? 'Auction net' : 'Auction value'} per {byHour ? 'hour' : 'clear'}</span>
				{#if noMarket && !timed}<strong class="muted">No sales</strong>
				{:else if direct !== null}
					<strong class={{ loss: direct < 0 }} title={quantity(direct / divisor) + ' Ely'}
						>{amount(direct / divisor)} <small>Ely</small></strong
					>
				{:else}<button onclick={() => showPrices()}>Review prices <ArrowRight size={15} /></button>{/if}
			</div>
			{#if service}
				<div>
					<span>With upgrade services</span>
					{#if needsQuote || alternative === null}
						<button onclick={() => showPrices(true)}>Add quote <ArrowRight size={15} /></button>
					{:else}
						<strong
							class={['potential', { loss: alternative < 0 }]}
							title={quantity(alternative / divisor) + ' Ely'}
							>{amount(alternative / divisor)} <small>Ely</small></strong
						>
					{/if}
				</div>
			{:else if timed && direct !== null}
				<div>
					<span>Net per {byHour ? 'clear' : 'hour'}</span>
					<strong class={['potential', { loss: direct < 0 }]}
						>{amount(direct / scale)} <small>Ely</small></strong
					>
				</div>
			{/if}
		</div>
		<div class="status">
			{#if !timed}
				<button class="hint" onclick={focusTime}
					><Clock size={15} />Add time to include buffs <ArrowRight size={15} /></button
				>
			{:else}
				<p class="hint">
					<Clock size={15} />{quantity(calculation.clearsPerHour)} clears/h · Buffs included
				</p>
			{/if}
			{#if provisional}
				<button class="prelim" onclick={() => showPrices()}>Preliminary prices</button
				>
			{/if}
		</div>
	</div>

	<div class="equation">
		<div><span>Gross sales</span><b>{amount(c.marketGrossEly * scale)}</b></div>
		<div><span>Auction fee</span><b>{amount(-c.marketFeeEly * scale)}</b></div>
		{#if c.marketConversionCostEly}
			<div><span>Conversion</span><b>{amount(-c.marketConversionCostEly * scale)}</b></div>
		{/if}
		<div>
			<span>Buffs{timed ? '' : ' / h'}</span><b
				>{h.buffCostEly === null ? 'Pending' : amount(-h.buffCostEly / divisor)}</b
			>
		</div>
	</div>
</section>

<style>
	.estimate {
		border: 1px solid var(--panel-stroke);
		border-radius: 18px;
		overflow: hidden;
		background: var(--ui);
		container: summary / inline-size;
	}
	.feature {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		background:
			radial-gradient(ellipse at 94% 73%, #69508b60, transparent 58%),
			linear-gradient(105deg, #2b2451ec 10%, #352c69c9 65%, #302e6b77),
			url(/art/starfall.webp) 0 5% / 205% auto;
		padding: 18px 24px;
		color: #fff;
	}
	.feature img {
		position: absolute;
		z-index: -1;
		right: 2%;
		bottom: 0;
		width: clamp(104px, 21%, 143px);
		filter: drop-shadow(0 8px 20px #f1a95048);
	}
	.heading,
	.heading > span,
	.hint,
	.totals button {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.heading {
		min-height: 33px;
		justify-content: space-between;
		font-size: 16px;
		font-weight: 660;
		letter-spacing: -0.02em;
	}
	.heading > span :global(svg) {
		color: #ffdb89;
	}
	.heading :global([data-slot='toggle-group']) {
		background: #171634da;
		padding: 3px;
		--foreground: white;
		--muted: #635199;
		--ring: #eee7ff;
	}
	.totals {
		display: flex;
		align-items: center;
		gap: clamp(22px, 7cqw, 85px);
		margin: 18px 0 13px;
		letter-spacing: -0.01em;
	}
	.totals span,
	.hint {
		font-size: 14px;
		color: #e0dcfc;
	}
	.totals strong {
		display: block;
		color: #ffda86;
		font-size: clamp(30px, 6cqw, 49px);
		line-height: 1.2;
		font-weight: 710;
		letter-spacing: -0.055em;
		white-space: nowrap;
	}
	.totals strong.potential {
		color: #f4efff;
		font-size: clamp(24px, 4.8cqw, 40px);
	}
	.totals strong.loss {
		color: #ffb4c6;
	}
	.totals strong.muted {
		font-size: 23px;
		color: #ede7ff;
	}
	.totals small {
		font-size: 0.52em;
		font-weight: 620;
		letter-spacing: -0.02em;
	}
	.totals button {
		margin-top: 8px;
		font-size: 17px;
		color: #ffda86;
	}
	button:hover {
		text-decoration: underline;
	}
	.hint {
		line-height: 1.5;
	}
	.status {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px 16px;
	}
	.prelim {
		color: #ffe1ac;
		font-size: 13px;
		font-weight: 600;
		text-decoration: underline;
		text-decoration-color: #ffda8966;
		text-underline-offset: 3px;
	}
	.heading :global(button[data-state='on']) {
		background: #675790;
		color: white;
	}
	@container summary (max-width:735px) {
		.status {
			max-width: 80%;
		}
		.feature img {
			width: 19%;
		}
	}
	@container summary (max-width:530px) {
		.status {
			max-width: 100%;
		}
		.totals {
			flex-wrap: wrap;
		}
		.feature img {
			display: none;
		}
	}
	.equation {
		display: flex;
		align-items: center;
		padding: 16px 0;
	}
	.equation div {
		flex: 1 1 0;
		text-align: center;
		min-width: 0;
	}
	.equation div + div {
		border-left: 1px solid var(--line);
	}
	.equation span {
		display: block;
		color: var(--soft);
		font-size: 13px;
	}
	.equation b {
		font-size: 17px;
		display: block;
		margin-top: 2px;
	}
	@container summary (max-width:625px) {
		.feature {
			padding: 14px 17px;
		}
		.feature img {
			width: 21%;
			right: 0;
			bottom: 1%;
		}
		.totals {
			gap: 24px;
		}
		.totals span,
		.hint {
			font-size: 13px;
		}
	}
	@container summary (max-width:505px) {
		.heading {
			font-size: 14px;
			flex-wrap: wrap;
		}
		.feature img {
			display: none;
		}

		.totals {
			margin: 12px 0;
			justify-content: space-between;
			gap: 12px;
			flex-wrap: wrap;
		}
		.totals span {
			font-size: 12px;
		}
		.totals strong {
			font-size: 26px;
		}
		.totals strong.potential {
			font-size: 23px;
		}
		.equation b {
			font-size: 14px;
		}
		.equation span {
			font-size: 11px;
		}
		.hint {
			font-size: 12px;
		}
	}
	@container summary (max-width:329px) {
		.feature {
			padding: 12px;
		}

		.equation {
			flex-wrap: wrap;
			row-gap: 10px;
		}
		.equation:has(:nth-child(4)) div {
			flex-basis: 50%;
		}
		.equation:has(:nth-child(4)) div:nth-child(3) {
			border-left: 0;
		}
	}
</style>
