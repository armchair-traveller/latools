<script lang="ts">
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { calculateDungeonEarnings } from '#lib/dungeon-earnings.js';
	import type { DungeonEarningsCatalog, DungeonEarningsSnapshot } from '#lib/types.ts';
	import { amount, quantity } from './display';

	type Time = { minutes: string; seconds: string };
	let {
		open = $bindable(),
		catalog,
		snapshot,
		portraits,
		clearTime,
		parseClearTime,
		clearTimes,
		yieldsFor,
		calculationBuffIds,
		priceOverrides,
		invalid,
		changeProfile
	}: {
		open: boolean;
		catalog: DungeonEarningsCatalog;
		snapshot: DungeonEarningsSnapshot;
		portraits: Record<string, string>;
		clearTime: number | null;
		parseClearTime: (time: Time) => number | null;
		clearTimes: Record<string, Time>;
		yieldsFor: (key: string) => Record<string, number>;
		calculationBuffIds: string[];
		priceOverrides: Record<string, number>;
		invalid: string[];
		changeProfile: (id: string, mode: string) => void;
	} = $props();
	let basis = $state('clear');
	let rows = $derived.by(() => {
		return catalog.dungeons
			.flatMap((dungeon) =>
				(['D5', 'D4'] as const).map((mode) => {
					const key = dungeon.id + ':' + mode;
					const time = clearTimes[key] ? parseClearTime(clearTimes[key]) : null;
					const seconds = basis === 'same' ? clearTime : time;
					const base = { key, dungeon, mode, seconds };
					if (basis !== 'clear' && !seconds) return { ...base, value: null, reason: 'Add time' };
					try {
						const result = calculateDungeonEarnings({
							catalog,
							snapshot,
							dungeonId: dungeon.id,
							difficulty: mode,
							clearTimeSeconds: seconds ?? 3600,
							priceOverrides,
							selectedBuffIds: calculationBuffIds,
							yieldOverrides: yieldsFor(key)
						});
						const value = basis === 'clear' ? result.perClear.marketNetEly : result.perHour.directNetEly;
						return { ...base, value, reason: value === null ? 'Check prices' : '' };
					} catch {
						return { ...base, value: null, reason: 'Check inputs' };
					}
				})
			)
			.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
	});
	let peak = $derived(Math.max(...rows.map((row) => row.value ?? 0), 1));

	function duration(seconds: number) {
		return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
	}
</script>

<Sheet.Root
	bind:open
	onOpenChangeComplete={(isOpen) => {
		if (!isOpen) basis = 'clear';
	}}
>
	<Sheet.Content class="data-[side=right]:w-full data-[side=right]:sm:max-w-xl gap-0">
		<Sheet.Header class="px-5 py-5 pr-12 gap-2">
			<Sheet.Title>Compare runs</Sheet.Title>
			<Sheet.Description
				>Compare auction earnings after fees, excluding upgrade services. Select a run to edit its time
				or drops.</Sheet.Description
			>
		</Sheet.Header>
		<div class="modes">
			<ToggleGroup.Root
				type="single"
				variant="outline"
				aria-label="Compare by"
				bind:value={
					() => basis,
					(v) => {
						if (v) basis = v;
					}
				}
			>
				<ToggleGroup.Item value="clear">Per clear</ToggleGroup.Item>
				<ToggleGroup.Item value="saved">Saved times</ToggleGroup.Item>
				{#if clearTime}<ToggleGroup.Item value="same">All at {duration(clearTime)}</ToggleGroup.Item
					>{/if}
			</ToggleGroup.Root>
			<p>
				{basis === 'clear' ? 'Ely per clear before buffs' : 'Net Ely per hour after buffs'} · Nova uses chest
				estimates and preliminary prices. Other prices are from August 2026 unless edited.
			</p>
		</div>
		{#if invalid.length}
			<p class="mx-5">Correct your unsaved price edits to compare runs.</p>
		{:else}
			<div class="ranking">
				{#each rows as row (row.key)}
					<button
						onclick={() => {
							changeProfile(row.dungeon.id, row.mode);
							open = false;
						}}
					>
						<img src={portraits[row.dungeon.id]} alt="" />
						<span>
							<b>{row.dungeon.name} · {row.mode}</b>
							{#if row.seconds && basis !== 'clear'}<small> · {duration(row.seconds)}</small>{/if}
							<span class="track"
								><span style:width={(Math.max(row.value ?? 0, 0) / peak) * 100 + '%'}></span></span
							>
						</span>
						<strong
							class={{ negative: (row.value ?? 0) < 0 }}
							title={row.value === null ? undefined : quantity(row.value) + ' Ely'}
							>{row.value === null ? row.reason : amount(row.value)}</strong
						>
						<ChevronRight size={16} />
					</button>
				{/each}
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<style>
	.modes {
		padding: 0 20px 14px;
		border-bottom: 1px solid var(--line);
	}
	.modes :global([data-state='on']) {
		background: var(--shade);
		color: var(--lit);
	}
	p {
		font-size: 13px;
		line-height: 1.5;
		color: var(--soft);
		margin-top: 12px;
	}
	.ranking {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 16px 15px;
	}
	button {
		display: grid;
		grid-template-columns: 42px 1fr auto 16px;
		gap: 12px;
		align-items: center;
		width: 100%;
		text-align: left;
		border-bottom: 1px solid var(--line);
		padding: 12px 4px;
	}
	button:hover {
		background: var(--hover);
	}
	img {
		height: 42px;
		width: 42px;
		border-radius: 9px;
		background: var(--subtle);
	}
	small {
		color: var(--soft);
		font-size: 12px;
	}
	strong {
		color: var(--ice);
		font-size: 15px;
	}
	.negative {
		color: var(--negative);
	}
	.track {
		display: block;
		margin-top: 7px;
		background: var(--line);
		border-radius: 12px;
		height: 5px;
	}
	.track span {
		background: var(--lit);
		height: 100%;
		display: block;
		border-radius: 12px;
	}
	@media (max-width: 410px) {
		.modes :global([data-slot='toggle-group']) {
			flex-wrap: wrap;
		}
		.modes {
			padding: 0 12px 10px;
		}
		.modes :global(button) {
			font-size: 12px;
		}
		button {
			gap: 7px;
			font-size: 13px;
		}
	}
</style>
