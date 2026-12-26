<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page, type ReadonlyURL } from '$app/state';
	import { SvelteSet } from 'svelte/reactivity';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import LockKeyhole from '@lucide/svelte/icons/lock-keyhole';
	import Check from '@lucide/svelte/icons/check';
	import Chart from '@lucide/svelte/icons/chart-no-axes-column';
	import Info from '@lucide/svelte/icons/info';
	import Clock from '@lucide/svelte/icons/clock-3';
	import Flask from '@lucide/svelte/icons/flask-conical';
	import Swords from '@lucide/svelte/icons/swords';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Alert from '#lib/components/ui/alert/index.ts';
	import ToolTitle from '#lib/components/tool-title.svelte';
	import * as Field from '#lib/components/ui/field/index.ts';
	import * as InputGroup from '#lib/components/ui/input-group/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import { remember } from '#lib/library.svelte.ts';
	import { calculateDungeonEarnings, priceDungeonBuffs } from '#lib/dungeon-earnings.js';
	import { migrateCouponPrices, restoreOverrides, reviewPrices, parseYield } from './prices.js';
	import CompareRuns from './compare-runs.svelte';
	import Estimate from './estimate.svelte';
	import Breakdown from './breakdown.svelte';
	import PriceSheet from './price-sheet.svelte';
	import { amount, quantity } from './display';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type Difficulty = 'D4' | 'D5';
	type TimeInput = { minutes: string; seconds: string };
	type PriceEntry = PageData['snapshot']['prices'][number];
	type Buff = PageData['catalog']['buffs'][number];
	type BuffSection = {
		id: string;
		title: string;
		description: string;
		exclusive: boolean;
		buffs: Buff[];
	};
	type PersistedState = {
		version: 1;
		snapshotId: string;
		selectedDungeonId: string;
		difficulty: Difficulty;
		clearTimes: Record<string, TimeInput>;
		yields: Record<string, Record<string, string>>;
		selectedBuffIds: string[];
		overrides: Record<string, string>;
	};

	// Dungeon bosses from the Global scenario objectives and the script portrait index.
	const portraits: Record<string, string> = {
		pleroma: '/npc/1331.png',
		emeraldia: '/npc/1401.png',
		'wings-of-icarus': '/npc/1428.png',
		'likimo-pelke': '/npc/1562.png',
		'amaranth-nova': '/npc/1659.png'
	};
	const storageKey = 'latale-dungeon-earnings-v1';
	const legacyStandardBuffIds = new Set([
		'combat-elixir',
		'guild-bulgogi-hamburger',
		'sweet-mutant-special-potion',
		'alvis-support-potion',
		'hunter-hp-recovery-kit-30',
		'mysterious-critical-damage-amplifier'
	]);
	const removedLegacyBuffIds = new Set([
		'guild-banana',
		'guild-bulgogi-hamburger',
		'guild-salad',
		'guild-tomato-sandwich',
		'guild-ham-sandwich',
		'sweet-mutant-special-potion',
		'mysterious-critical-chance-amplifier',
		'mysterious-damage-amplifier'
	]);
	const legacyBuffIdMigrations: Record<string, string> = {
		'combat-elixir': 'flasks',
		'utility-elixir': 'flasks',
		'heroes-attack-nostrum': 'heroes-set',
		'heroes-attack-nostrum-i': 'heroes-set',
		'heroes-attack-nostrum-2': 'heroes-attack-nostrum-ii'
	};
	const exclusiveGroupCopy: Record<string, { title: string; description: string }> = {
		'heroes-attack': {
			title: 'Hero’s nostrum',
			description: "Choose the full Hero's Set or Attack Nostrum II by itself."
		},
		syrup: {
			title: 'Syrup',
			description:
				'Choose one syrup. Advanced Premium uses the cheaper of its market price or two Premium Syrups.'
		}
	};
	const emptyTime = (): TimeInput => ({ minutes: '', seconds: '' });
	const defaultDungeonId = 'amaranth-nova';
	let selectedDungeonId = $state(defaultDungeonId);
	let difficulty = $state<Difficulty>('D5');
	let clearTimes = $state<Record<string, TimeInput>>({});
	let overrides = $state<Record<string, string>>({});
	let drafts = $state<Record<string, string>>({});
	let comparing = $state(false);
	let assumptionsOpen = $state(false);
	let focusQuote = $state(false);
	function showPrices(quote = false) {
		focusQuote = quote;
		assumptionsOpen = true;
	}
	let yields = $state<PersistedState['yields']>({});
	let hourly = $state(true);
	let resetPending = $state(false);
	let hydrated = $state(false);
	let profileKey = $derived(`${selectedDungeonId}:${difficulty}`);
	let selectedYields = $derived(yields[profileKey] ?? {});
	function yieldsFor(key: string) {
		const values: Record<string, number> = {};
		for (const [id, raw] of Object.entries(yields[key] ?? {})) {
			const value = parseYield(raw);
			if (value !== null) values[id] = value;
		}
		return values;
	}
	function updateYield(id: string, raw: string) {
		if (!raw.trim()) {
			if (yields[profileKey]) delete yields[profileKey][id];
		} else {
			yields[profileKey] ??= {};
			yields[profileKey][id] = raw;
		}
	}

	let essentialBuffs = $derived(data.catalog.buffs.filter((buff) => buff.essential));
	let optionalBuffSections = $derived.by(buildOptionalBuffSections);
	let optionalBuffsInDisplayOrder = $derived(optionalBuffSections.flatMap((section) => section.buffs));
	let standardBuffIds = $derived(
		optionalBuffsInDisplayOrder.filter((buff) => buff.standardPreset).map((buff) => buff.id)
	);
	let selectedBuffIds = $derived([...standardBuffIds]);
	let calculationBuffIds = $derived([
		...optionalBuffsInDisplayOrder
			.filter((buff) => selectedBuffIds.includes(buff.id))
			.map((buff) => buff.id),
		...essentialBuffs.map((buff) => buff.id)
	]);

	let selectedDungeon = $derived(
		data.catalog.dungeons.find((dungeon) => dungeon.id === selectedDungeonId) ?? data.catalog.dungeons[0]
	);
	let selectedProfile = $derived(selectedDungeon?.difficulties[difficulty]);

	let selectedTime = $derived(clearTimes[profileKey] ?? emptyTime());
	let clearTime = $derived.by(() => parseClearTime(selectedTime));
	let timeError = $derived.by(() => getTimeError(selectedTime));
	let rewardItemsById = $derived(new Map(data.catalog.rewardItems.map((item) => [item.id, item])));
	let recipesById = $derived(new Map(data.catalog.serviceRecipes.map((recipe) => [recipe.id, recipe])));
	let buffsById = $derived(new Map(data.catalog.buffs.map((buff) => [buff.id, buff])));
	let editablePriceEntries = $derived(data.snapshot.prices.filter((price) => isPriceEditable(price)));
	let editablePriceIds = $derived(new Set(editablePriceEntries.map((price) => price.itemId)));
	let selectedPriceIds = $derived.by(() => {
		const ids = new SvelteSet<string>();
		if (selectedProfile) {
			for (const reward of selectedProfile.rewards) {
				const item = rewardItemsById.get(reward.itemId);
				if (item?.route === 'market') ids.add(item.marketPriceItemId ?? item.id);
			}
			for (const strategyId of selectedProfile.serviceStrategyIds) {
				const recipe = recipesById.get(strategyId);
				if (recipe) ids.add(recipe.customerPriceItemId);
			}
		}
		for (const buffId of calculationBuffIds) {
			const buff = buffsById.get(buffId);
			if (buff?.priceItemId) ids.add(buff.priceItemId);
			if (buff?.alternativePrice) ids.add(buff.alternativePrice.priceItemId);
		}
		return ids;
	});
	let review = $derived(reviewPrices({ ...overrides, ...drafts }, selectedPriceIds, overrides));
	let validOverrideValues = $derived(review.values);
	let overrideCount = $derived(Object.keys(validOverrideValues).length);
	let selectedPrices = $derived(
		editablePriceEntries.filter((price) => selectedPriceIds.has(price.itemId))
	);
	let missingPrices = $derived(
		selectedPrices.filter((p) => p.status === 'pending' && !Object.hasOwn(validOverrideValues, p.itemId))
	);
	let marketPrices = $derived(
		selectedPrices.filter((p) => p.kind !== 'buff' && !Object.hasOwn(validOverrideValues, p.itemId))
	);
	let provisional = $derived(marketPrices.some((p) => p.provisional));
	let marketDate = $derived(marketPrices.find((p) => p.kind === 'market')?.asOf);
	let custom = $derived(selectedPrices.some((p) => Object.hasOwn(validOverrideValues, p.itemId)));
	let calculationAttempt = $derived.by(() => {
		if (!selectedDungeon || !selectedProfile || review.blocking.length > 0) {
			return { result: null, error: null };
		}
		try {
			return {
				result: calculateDungeonEarnings({
					catalog: data.catalog,
					snapshot: data.snapshot,
					dungeonId: selectedDungeon.id,
					difficulty,
					// Until a time is entered only the per-clear proceeds are shown.
					clearTimeSeconds: clearTime ?? 3600,
					yieldOverrides: yieldsFor(profileKey),
					selectedBuffIds: calculationBuffIds,
					priceOverrides: validOverrideValues
				}),
				error: null
			};
		} catch {
			return {
				result: null,
				error: 'The result is too large. Check your time, prices and drop counts.'
			};
		}
	});
	let calculation = $derived(calculationAttempt.result);

	let invalidPriceName = $derived.by(() => {
		const first = editablePriceEntries.find((price) => price.itemId === review.blocking[0]);
		return first ? priceLabel(first) : 'this run';
	});
	let calculationError = $derived(
		review.blocking.length ? 'Check the price for ' + invalidPriceName + '.' : calculationAttempt.error
	);
	let timeLabel = $derived(
		String(Math.floor((clearTime ?? 0) / 60)).padStart(2, '0') +
			':' +
			String((clearTime ?? 0) % 60).padStart(2, '0')
	);

	let buffCosts = $derived.by(() => {
		const prices = new Map(data.snapshot.prices.map((price) => [price.itemId, price]));
		const costs = new Map<string, number | null>();
		for (const buff of data.catalog.buffs) {
			try {
				const { buffRows } = priceDungeonBuffs([buff], prices, validOverrideValues);
				costs.set(buff.id, buffRows[0].costPerHourEly);
			} catch {
				// An extreme override on one alternative should not blank every other price.
				costs.set(buff.id, null);
			}
		}
		return costs;
	});

	function sumCosts(ids: string[]) {
		let sum = 0;
		for (const id of ids) {
			const value = buffCosts.get(id);
			if (value == null) return null;
			sum += value;
		}
		return sum;
	}

	function isPriceEditable(price: PriceEntry): boolean {
		if (price.kind !== 'buff') return true;
		return data.catalog.buffs.some(
			(buff) =>
				(buff.priceItemId === price.itemId || buff.alternativePrice?.priceItemId === price.itemId) &&
				buff.priceEditable
		);
	}

	function buildOptionalBuffSections(): BuffSection[] {
		const optionalBuffs = data.catalog.buffs.filter((buff) => !buff.essential);
		const sections: BuffSection[] = [];
		const grouped: Record<string, Buff[]> = {};
		for (const buff of optionalBuffs) {
			if (!buff.exclusivityGroup) continue;
			const group = grouped[buff.exclusivityGroup] ?? [];
			group.push(buff);
			grouped[buff.exclusivityGroup] = group;
		}
		for (const groupId of ['syrup', 'heroes-attack']) {
			const groupBuffs = grouped[groupId];
			if (!groupBuffs) continue;
			const buffs = [...groupBuffs].sort((a, b) => Number(b.standardPreset) - Number(a.standardPreset));
			const copy = exclusiveGroupCopy[groupId];
			sections.push({
				id: groupId,
				title: copy?.title ?? groupId.replaceAll('-', ' '),
				description: copy?.description ?? 'Choose one option from this exclusive group.',
				exclusive: true,
				buffs
			});
		}

		const stackable = optionalBuffs.filter((buff) => !buff.exclusivityGroup);
		if (stackable.length > 0) {
			sections.push({
				id: 'optional-stackable',
				title: 'Additional optional buff',
				description: 'Can be used alongside the other optional choices.',
				exclusive: false,
				buffs: stackable
			});
		}
		return sections;
	}

	function buffPriceLabel(catalogBuff: Buff): string {
		if (catalogBuff.priceMode === 'fixed-zero') return 'No Ely cost';
		return catalogBuff.priceEditable ? 'Market price' : 'Fixed cost';
	}

	function isLegacyStandardPreset(values: unknown[]): boolean {
		const ids = new Set(values.filter((value): value is string => typeof value === 'string'));
		return (
			ids.size === legacyStandardBuffIds.size &&
			[...legacyStandardBuffIds].every((buffId) => ids.has(buffId))
		);
	}

	function parseNonnegativeInteger(value: string): number | null {
		if (value.trim() === '') return 0;
		const parsed = Number(value);
		return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
	}

	function parseClearTime(value: TimeInput): number | null {
		const minutes = parseNonnegativeInteger(value.minutes);
		const seconds = parseNonnegativeInteger(value.seconds);
		if (minutes === null || seconds === null || seconds > 59) return null;
		const total = minutes * 60 + seconds;
		return Number.isSafeInteger(total) && total > 0 ? total : null;
	}

	function getTimeError(value: TimeInput): string | null {
		if (value.minutes.trim() === '' && value.seconds.trim() === '') return null;
		const minutes = parseNonnegativeInteger(value.minutes);
		const seconds = parseNonnegativeInteger(value.seconds);
		if (minutes === null) return 'Minutes must be a safe whole number of zero or more.';
		if (seconds === null || seconds > 59) return 'Seconds must be a whole number from 0 to 59.';
		if (minutes === 0 && seconds === 0) return 'Clear time must be greater than zero.';
		if (!Number.isSafeInteger(minutes * 60 + seconds)) return 'Clear time is too large.';
		return null;
	}

	function updateTime(part: keyof TimeInput, event: Event) {
		const value = (event.currentTarget as HTMLInputElement).value;
		clearTimes[profileKey] = { ...selectedTime, [part]: value };
	}

	function loadProfile(url: ReadonlyURL) {
		const id = url.searchParams.get('dungeon');
		const mode = url.searchParams.get('difficulty');
		if (id && data.catalog.dungeons.some((d) => d.id === id)) selectedDungeonId = id;
		if (mode === 'D4' || mode === 'D5') difficulty = mode;

		resetPending = false;
	}

	afterNavigate(({ to, shallow }) => {
		if (hydrated && to && !shallow) loadProfile(to.url);
	});

	function changeProfile(id: string, mode: string) {
		if (!id || (mode !== 'D4' && mode !== 'D5')) return;
		selectedDungeonId = id;
		difficulty = mode;
		resetPending = false;
		// Keep incoming search links consistent when a player edits the profile.
		const current = page.shallow?.url ?? page.url;
		if (current.searchParams.has('dungeon') || current.searchParams.has('difficulty')) {
			const url = new URL(current.href);
			url.searchParams.set('dungeon', id);
			url.searchParams.set('difficulty', mode);
			void goto(url, { shallow: true, replace: true, state: page.state });
		}
	}

	function setBuff(buff: Buff, checked: boolean) {
		if (buff.essential) return;
		let next = selectedBuffIds.filter((buffId) => buffId !== buff.id);
		if (checked) {
			if (buff.exclusivityGroup) {
				next = next.filter(
					(buffId) => buffsById.get(buffId)?.exclusivityGroup !== buff.exclusivityGroup
				);
			}
			next.push(buff.id);
		}
		selectedBuffIds = next;
	}

	function normalizeBuffIds(values: unknown[]): string[] {
		const normalized: string[] = [];
		const usedGroups: string[] = [];
		for (const value of values) {
			if (typeof value !== 'string' || normalized.includes(value)) continue;
			if (removedLegacyBuffIds.has(value)) continue;
			const migratedId = legacyBuffIdMigrations[value] ?? value;
			const resolvedId = buffsById.has(migratedId) ? migratedId : value;
			if (normalized.includes(resolvedId)) continue;
			const buff = buffsById.get(resolvedId);
			if (!buff || buff.essential) continue;
			if (buff.exclusivityGroup && usedGroups.includes(buff.exclusivityGroup)) continue;
			normalized.push(resolvedId);
			if (buff.exclusivityGroup) usedGroups.push(buff.exclusivityGroup);
		}
		return normalized;
	}

	function resetSetup() {
		changeProfile(defaultDungeonId, 'D5');
		clearTimes = {};
		yields = {};
		selectedBuffIds = [...standardBuffIds];
	}

	function priceLabel(price: PriceEntry): string {
		if (price.kind === 'market') {
			const pricedRewards = data.catalog.rewardItems.filter(
				(item) => (item.marketPriceItemId ?? item.id) === price.itemId
			);
			if (pricedRewards.length === 1) return pricedRewards[0].name;
			const dungeon = data.catalog.dungeons.find((d) =>
				d.difficulties.D4.rewards.some((r) => r.itemId === pricedRewards[0]?.id)
			);
			if (dungeon) return dungeon.name + ' · 2,000-material coupon';
			return price.itemId;
		}
		if (price.kind === 'service') {
			return (
				data.catalog.serviceRecipes.find((recipe) => recipe.customerPriceItemId === price.itemId)
					?.name ?? price.itemId
			);
		}
		if (price.kind === 'cost') return price.itemId;
		return (
			data.catalog.buffs.find(
				(buff) =>
					buff.priceItemId === price.itemId || buff.alternativePrice?.priceItemId === price.itemId
			)?.name ?? price.itemId
		);
	}

	function isRecord(value: unknown): value is Record<string, unknown> {
		return typeof value === 'object' && value !== null && !Array.isArray(value);
	}

	function hydrateSavedState(value: unknown): boolean {
		if (!isRecord(value) || value.version !== 1) return false;
		if (
			typeof value.selectedDungeonId === 'string' &&
			data.catalog.dungeons.some((dungeon) => dungeon.id === value.selectedDungeonId)
		) {
			selectedDungeonId = value.selectedDungeonId;
		}
		if (value.difficulty === 'D4' || value.difficulty === 'D5') difficulty = value.difficulty;
		if (isRecord(value.clearTimes)) {
			const restoredTimes: Record<string, TimeInput> = {};
			for (const [key, time] of Object.entries(value.clearTimes)) {
				if (isRecord(time) && typeof time.minutes === 'string' && typeof time.seconds === 'string') {
					restoredTimes[key] = { minutes: time.minutes, seconds: time.seconds };
				}
			}
			clearTimes = restoredTimes;
		}
		if (Array.isArray(value.selectedBuffIds)) {
			selectedBuffIds = isLegacyStandardPreset(value.selectedBuffIds)
				? [...standardBuffIds]
				: normalizeBuffIds(value.selectedBuffIds);
		}
		if (isRecord(value.overrides))
			overrides = restoreOverrides(migrateCouponPrices(value.overrides), editablePriceIds);
		if (isRecord(value.yields)) {
			for (const dungeon of data.catalog.dungeons) {
				for (const mode of ['D4', 'D5'] as const) {
					const key = dungeon.id + ':' + mode;
					const saved = value.yields[key];
					if (!isRecord(saved)) continue;
					for (const { itemId } of dungeon.difficulties[mode].rewards) {
						const raw = saved[itemId];
						if (typeof raw === 'string' && parseYield(raw) !== null) {
							yields[key] ??= {};
							yields[key][itemId] = raw;
						}
					}
				}
			}
		}
		return true;
	}

	onMount(() => {
		let restored = false;
		try {
			const saved = localStorage.getItem(storageKey);
			if (saved) restored = hydrateSavedState(JSON.parse(saved));
		} catch {
			// Ignore malformed or unavailable browser storage and keep safe defaults.
		}
		if (!restored) selectedBuffIds = [...standardBuffIds];
		loadProfile(page.url);
		hydrated = true;
	});

	$effect(() => {
		if (!hydrated) return;
		const saved: PersistedState = {
			version: 1,
			snapshotId: data.snapshot.id,
			selectedDungeonId,
			difficulty,
			clearTimes: $state.snapshot(clearTimes),
			yields: $state.snapshot(yields),
			selectedBuffIds: [...selectedBuffIds],
			overrides: review.persist
		};
		try {
			localStorage.setItem(storageKey, JSON.stringify(saved));
		} catch {
			// Storage can be disabled; the estimator remains fully usable for this visit.
		}
	});

	$effect(() => {
		if (!hydrated || !selectedDungeon) return;
		if (!clearTime || !calculation || calculation.perHour.directNetEly === null) {
			remember('dungeon', {
				title: calculationError ? 'Check setup' : clearTime ? 'Review prices' : 'Add clear time',
				detail: selectedDungeon.name + ' ' + difficulty
			});
			return;
		}
		remember('dungeon', {
			title: amount(calculation.perHour.directNetEly),
			detail: selectedDungeon.name + ' ' + difficulty + ' · ' + timeLabel,
			unit: 'Ely/h'
		});
	});
</script>

<svelte:head>
	<title>Dungeon Earnings Estimator · LaTale Tools</title>
	<meta
		name="description"
		content="Estimate direct-market and service-inclusive LaTale dungeon earnings per hour from expected rewards, clear time, and buff costs."
	/>
</svelte:head>

{#snippet timeField(part: keyof TimeInput)}
	{const minutes = $derived(part === 'minutes')}
	<InputGroup.Root>
		<InputGroup.Input
			id={'clear-' + part}
			aria-label={minutes ? 'Minutes' : 'Seconds'}
			inputmode="numeric"
			autocomplete="off"
			type="text"
			aria-invalid={!!timeError}
			aria-describedby="clear-hint"
			placeholder="00"
			value={selectedTime[part]}
			oninput={(event) => updateTime(part, event)}
			onfocus={(event) => event.currentTarget.select()}
			onblur={() => {
				if (selectedTime[part].length === 1 && !timeError) {
					clearTimes[profileKey] = { ...selectedTime, [part]: selectedTime[part].padStart(2, '0') };
				}
			}}
		/>
		<InputGroup.Addon align="inline-end">{minutes ? 'min' : 'sec'}</InputGroup.Addon>
	</InputGroup.Root>
{/snippet}

<ToolTitle>
	<div class="actions">
		<Button
			variant="outline"
			size="lg"
			aria-label="Compare runs"
			title="Compare runs"
			onclick={() => (comparing = true)}
		>
			<Chart data-icon="inline-start" /><span>Compare runs</span>
		</Button>
		<Button
			variant="outline"
			size="lg"
			onclick={() => showPrices()}
			aria-label="Edit prices"
		>
			<SlidersHorizontal data-icon="inline-start" />
			<span
				>Prices
				{#if review.invalid.length}<span class="error">({review.invalid.length} invalid)</span>
				{:else if overrideCount}
					({overrideCount}){/if}</span
			>
		</Button>
	</div>
</ToolTitle>

<div class="earnings">
	<div class="places">
		<ToggleGroup.Root
			type="single"
			spacing={1}
			aria-label="Dungeon"
			bind:value={() => selectedDungeonId, (id) => changeProfile(id, difficulty)}
		>
			{#each [...data.catalog.dungeons].reverse() as dungeon (dungeon.id)}
				<ToggleGroup.Item
					value={dungeon.id}
					aria-label={dungeon.name}
					title={dungeon.name + ' · ' + dungeon.requirement.label}
				>
					<img class="landscape" src={dungeon.image} alt="" />
					<img class="portrait" src={portraits[dungeon.id]} alt="" />
					<span class="shade"></span>
					<span class="place"><b>{dungeon.name}</b><small>{dungeon.requirement.label}</small></span>
					<span class="short"
						>{dungeon.name === 'Amaranth Nova'
							? 'Nova'
							: dungeon.name.replace('Wings of ', '').split(' ')[0]}</span
					>
					{#if selectedDungeonId === dungeon.id}<span class="selected"><Check strokeWidth={3} /></span
						>{/if}
				</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	</div>

	<div class="workspace">
		<section class="setup panel">
			<div class="between">
				<h2><Swords size={19} /> Run settings</h2>
				<Button
					variant="ghost"
					size="sm"
					aria-label="Reset setup"
					aria-expanded={resetPending}
					onclick={() => (resetPending = !resetPending)}
					><RotateCcw data-icon="inline-start" />Reset</Button
				>
			</div>
			{#if resetPending}
				<Alert.Root class="mb-3">
					<Alert.Title>Reset all runs?</Alert.Title>
					<Alert.Description>
						<p>Clear saved times and drop counts, and restore standard buffs. Keep custom prices.</p>
						<div class="flex gap-2">
							<Button variant="outline" onclick={() => (resetPending = false)}>Cancel</Button>
							<Button onclick={resetSetup}>Reset setup</Button>
						</div>
					</Alert.Description>
				</Alert.Root>
			{/if}
			<Field.Group class="gap-4">
				<Field.Field>
					<span id="difficulty-label">Difficulty</span>
					<div class="difficulty">
						<ToggleGroup.Root
							type="single"
							spacing={1}
							aria-labelledby="difficulty-label"
							bind:value={() => difficulty, (mode) => changeProfile(selectedDungeonId, mode)}
						>
							{#each ['D4', 'D5'] as mode (mode)}
								<ToggleGroup.Item value={mode} aria-label={'Difficulty ' + mode[1]}>
									{mode}
									{#if difficulty === mode}<Check strokeWidth={2.5} />{/if}
								</ToggleGroup.Item>
							{/each}
						</ToggleGroup.Root>
					</div>
				</Field.Field>
				<Field.Field data-invalid={!!timeError}>
					<div class="between">
						<span id="time-title">Clear time</span>
						{#if clearTime}<small class="pace"
								><Clock size={14} />{quantity(3600 / clearTime)} clears/h</small
							>{/if}
					</div>
					<div role="group" aria-labelledby="time-title" class="time">
						{@render timeField('minutes')} <span>:</span>
						{@render timeField('seconds')}
					</div>
					<small id="clear-hint" class={{ error: !!timeError }}
						>{timeError ?? 'Include loading and reset time.'}</small
					>
				</Field.Field>
			</Field.Group>
		</section>

		<div class="results">
			{#if calculation}
				<Estimate
					{calculation}
					timed={!!clearTime}
					dungeon={selectedDungeon.name}
					{provisional}
					bind:hourly
					focusTime={() => document.getElementById('clear-minutes')?.focus()}
					{showPrices}
				/>
				{#key profileKey}
					<Breakdown
						{calculation}
						timed={!!clearTime}
						hourly={hourly && !!clearTime}
						{provisional}
						{marketDate}
						{custom}
						{selectedYields}
						{updateYield}
						rewards={selectedProfile.rewards}
						resetYields={() => delete yields[profileKey]}
						{showPrices}
						feeRate={data.catalog.market.feeRate}
					/>
				{/key}
			{:else}
				<Alert.Root variant="destructive">
					<Alert.Title>Check your inputs</Alert.Title>
					<Alert.Description>
						{calculationError}
						<Button onclick={() => showPrices()}>Review prices</Button>
						{#if calculationAttempt.error && Object.keys(selectedYields).length}
							<Button variant="outline" onclick={() => delete yields[profileKey]}
								>Reset drops for this run</Button
							>
						{/if}
					</Alert.Description>
				</Alert.Root>
			{/if}
		</div>

		<section class="buffs panel">
			<div class="between">
				<h2><Flask size={19} /> Buffs</h2>
				<strong>{amount(sumCosts(calculationBuffIds))} Ely/h</strong>
			</div>
			{#each optionalBuffSections as section (section.id)}
				<Field.Set class="gap-0">
					<Field.Legend class="sr-only">{section.title}</Field.Legend>
					{#if section.exclusive}
						<div class="grouping between">
							<span title={section.description}>{section.title}</span>
							<label class="none">
								<input
									type="radio"
									name={section.id}
									value="none"
									aria-label={'No ' + section.title.toLowerCase()}
									checked={!section.buffs.some((buff) => selectedBuffIds.includes(buff.id))}
									onchange={() =>
										(selectedBuffIds = selectedBuffIds.filter(
											(id) => !section.buffs.some((buff) => buff.id === id)
										))}
								/>
								None
							</label>
						</div>
					{/if}
					{#each section.buffs as buff (buff.id)}
						{const chosen = $derived(selectedBuffIds.includes(buff.id))}
						<label
							class={['buff', { chosen, optional: !section.exclusive }]}
							title={buff.description +
								' · ' +
								quantity(buff.durationSeconds / 60) +
								' min · ' +
								buffPriceLabel(buff)}
						>
							<input
								id={'buff-' + buff.id}
								type={section.exclusive ? 'radio' : 'checkbox'}
								name={section.id}
								checked={chosen}
								value={buff.id}
								aria-label={'Use ' + buff.name}
								onchange={(event) => setBuff(buff, event.currentTarget.checked)}
							/>
							<img src={buff.icon} alt="" />
							<span>{buff.name}</span>
							<small>{amount(buffCosts.get(buff.id) ?? null)}</small>
						</label>
					{/each}
				</Field.Set>
			{/each}
			<details class="baseline">
				<summary
					><LockKeyhole size={15} />{essentialBuffs.length} essentials included
					<ChevronDown size={15} /><small>{amount(sumCosts(essentialBuffs.map((b) => b.id)))}</small
					></summary
				>
				{#each essentialBuffs as buff (buff.id)}
					<div class="buff essential">
						<img src={buff.icon} alt="" />
						<span
							>{buff.name}<small
								>{buffPriceLabel(buff)} · {quantity(buff.durationSeconds / 60)} min</small
							></span
						>
						<small>{amount(buffCosts.get(buff.id) ?? null)}</small>
					</div>
				{/each}
			</details>
		</section>
	</div>

	<details class="info">
		<summary><Info size={16} /> How earnings are calculated <ChevronDown size={16} /></summary>
		<div class="notes">
			<div>
				<h3>Market sales</h3>
				<p>
					Each sale costs 1% of its listing. A material coupon requires 2,000 of one material plus 100m
					Ely. Values average over many clears, so a fraction of a coupon counts toward earnings.
				</p>
			</div>
			<div>
				<h3>Upgrade services</h3>
				<p>
					When offered, upgrades use materials in the order shown. Buyers supply equipment and Seal
					Locks. You pay the upgrade cost and sell the remaining tradable rewards. Buyer demand and time
					to sell are excluded.
				</p>
			</div>
			<div>
				<h3>Drop estimates</h3>
				<p>
					Nova uses a regular chest estimate and includes two ore crystals on D5. Other dungeons use
					capped drop observations including salvaged bases. Extra point chests, mission bonuses and rare
					drops are excluded. Set your own averages in Drops.
				</p>
			</div>
			<div>
				<h3>Global data</h3>
				<p>
					Recipes and item data use the Dec 24, 2026 Global client. Prices are dated estimates. Your
					times and drops are saved for each difficulty on this device. Buffs and prices apply to all
					runs.
				</p>
			</div>
			<div>
				<h3>Buff costs</h3>
				<p>
					Costs are prorated by duration. Advanced Premium Syrup uses the cheaper of its listing or two
					Premium Syrups. Changing buffs affects costs only. Update your time and drops if they change.
				</p>
			</div>
			<div>
				<h3>References</h3>
				{#each data.catalog.sources as source (source.id)}{#if source.url}<a
							href={source.url}
							target="_blank"
							rel="noreferrer">{source.title} ↗</a
						>{/if}{/each}
			</div>
		</div>
	</details>
</div>

<CompareRuns
	bind:open={comparing}
	catalog={data.catalog}
	snapshot={data.snapshot}
	{portraits}
	{clearTime}
	{parseClearTime}
	{clearTimes}
	{yieldsFor}
	{calculationBuffIds}
	priceOverrides={validOverrideValues}
	invalid={review.invalid}
	{changeProfile}
/>

<PriceSheet
	bind:open={assumptionsOpen}
	bind:overrides
	bind:drafts
	prices={editablePriceEntries}
	{priceLabel}
	selected={selectedPriceIds}
	invalid={review.invalid}
	missing={focusQuote ? missingPrices.map((price) => price.itemId) : []}
/>

<style>
	.actions {
		display: flex;
		gap: 10px;
	}
	@media (max-width: 590px) {
		.actions {
			gap: 6px;
		}
		.actions span {
			display: none;
		}
		.actions :global(button) {
			padding: 0;
			width: 34px;
		}
	}
	@media (max-width: 360px) {
		.actions :global(button) {
			width: 30px;
		}
	}
	.earnings {
		container: earn / inline-size;
		--panel-gap: clamp(16px, 1.9cqw, 26px);
	}
	.places :global([data-slot='toggle-group']) {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(10px, 1.25cqw, 18px);
		margin-bottom: var(--panel-gap);
	}
	.places :global([data-slot='toggle-group-item']) {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		border-radius: 15px;
		display: flex;
		align-items: flex-end;
		justify-content: flex-start;
		border: 0;
		height: clamp(112px, 10.6cqw, 146px);
		box-shadow: 0 0 0 1px var(--line);
		padding: 14px;
		color: white;
		text-shadow: 0 1px 5px #070713;
		transition: box-shadow 0.2s;
	}
	.places :global([data-state='on']) {
		box-shadow:
			0 0 0 2px var(--button),
			0 4px 20px var(--hover);
	}
	.landscape,
	.shade,
	.portrait {
		position: absolute;
		z-index: -1;
		pointer-events: none;
	}
	.landscape,
	.shade {
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.shade {
		background:
			linear-gradient(0deg, #0b0e23f7, #10132f9c 37%, #18162d0a 85%),
			linear-gradient(60deg, #1413256e, transparent 65%);
	}
	.portrait {
		width: clamp(94px, 9.7cqw, 132px);
		right: 0;
		top: 1px;
		filter: drop-shadow(0 3px 8px #15122770);
		transition: transform 0.22s;
	}
	@media (hover: hover) and (prefers-reduced-motion: no-preference) {
		.places :global(button:hover .portrait) {
			transform: scale(1.08);
		}
	}
	.place {
		display: grid;
		gap: 3px;
		justify-items: start;
		line-height: 1.22;
	}
	.place b {
		font-size: clamp(16px, 1.64cqw, 21px);
		letter-spacing: -0.028em;
	}
	.place small {
		font-size: 13px;
		color: #ececfe;
	}
	.selected {
		position: absolute;
		top: 10px;
		left: 11px;
		width: 23px;
		height: 23px;
		border-radius: 50%;
		background: #deceff;
		color: #392563;
		display: grid;
		place-items: center;
		box-shadow: 0 2px 8px #22144766;
	}
	.short {
		display: none;
	}
	.workspace,
	.results {
		display: grid;
		grid-template-columns: minmax(320px, 34%) minmax(0, 1fr);
		align-items: start;
		gap: var(--panel-gap);
	}
	.workspace {
		grid-template-rows: auto 1fr;
	}
	.results {
		grid-template-columns: 1fr;
		grid-column: 2;
		grid-row: 1 / span 2;
		min-width: 0;
	}
	.panel {
		padding: 20px clamp(16px, 2cqw, 24px);
		border-radius: 18px;
		background: var(--ui);
		border: 1px solid var(--panel-stroke);
	}
	.between,
	h2,
	.pace,
	.none,
	summary,
	.buff,
	.grouping {
		display: flex;
		gap: 8px;
		align-items: center;
	}
	.between {
		justify-content: space-between;
	}
	.setup > .between {
		margin-bottom: 12px;
	}
	h2 {
		font-size: 20px;
		gap: 10px;
	}
	h2 :global(svg),
	.pace,
	.buffs strong {
		color: var(--lit);
	}
	.buffs strong {
		font-size: 15px;
	}
	#time-title,
	#difficulty-label {
		font-size: 14px;
		line-height: 1.45;
		font-weight: 600;
	}
	small,
	.none {
		font-size: 13px;
		line-height: 1.45;
		color: var(--soft);
	}
	.difficulty :global([data-slot='toggle-group']) {
		width: 100%;
		padding: 4px;
		background: var(--field);
		border: 1px solid var(--line);
		border-radius: 12px;
	}
	.difficulty :global(button) {
		flex: 1;
		text-align: center;
		font-size: 16px;
		font-weight: 650;
		min-height: 35px;
		color: var(--soft);
	}
	.difficulty :global([data-state='on']) {
		background: var(--shade);
		color: var(--lit);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--lit) 38%, transparent);
	}
	.time {
		display: grid;
		align-items: center;
		grid-template-columns: 1fr auto 1fr;
		gap: 9px;
		color: var(--soft);
		font-size: 21px;
	}
	.time :global([data-slot='input-group']) {
		background: var(--field);
		height: 46px;
	}
	.time :global(input) {
		font-size: 21px;
		font-weight: 630;
		color: var(--ink);
		padding-left: 14px;
	}
	.error {
		color: var(--negative);
	}
	.grouping {
		color: var(--soft);
		font-size: 13px;
		font-weight: 600;
		margin: 13px 0 3px;
	}
	input {
		accent-color: var(--button);
		width: 16px;
		height: 16px;
		cursor: pointer;
		flex: none;
	}
	.none {
		cursor: pointer;
		padding: 3px 0;
		font-weight: 500;
	}
	.buff {
		min-height: 43px;
		gap: 10px;
		font-size: 14px;
		line-height: 1.3;
		color: var(--soft);
		padding: 6px 0;
		cursor: pointer;
	}
	.buff img,
	.essential img {
		width: 27px;
		height: 27px;
	}
	.chosen,
	.essential,
	.buff:hover,
	.none:hover {
		color: var(--ink);
	}
	.buff.chosen {
		font-weight: 630;
	}
	.chosen small {
		color: var(--ink);
	}
	.buff > small,
	.baseline small {
		margin-left: auto;
		flex: none;
	}
	.buff.optional,
	.baseline {
		border-top: 1px solid var(--line);
		padding-top: 14px;
		margin-top: 9px;
	}
	.essential {
		font-size: 13px;
		cursor: auto;
	}
	.essential span small {
		display: block;
		font-size: 12px;
	}
	.buffs {
		grid-column: 1;
	}
	summary {
		list-style: none;
		font-size: 14px;
		font-weight: 560;
		cursor: pointer;
		color: var(--soft);
	}
	details[open] > summary :global(svg:last-of-type) {
		transform: rotate(180deg);
	}
	.info {
		margin: 20px 0;
	}
	.info summary {
		width: fit-content;
	}
	.info summary:hover,
	a {
		color: var(--lit);
	}
	.notes {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
		gap: 20px;
		padding: 20px 0;
	}
	h3 {
		font-size: 16px;
		margin-bottom: 6px;
	}
	.notes p,
	.notes a {
		font-size: 14px;
		line-height: 1.6;
		color: var(--soft);
	}
	.notes a {
		display: block;
		color: var(--lit);
	}
	@container earn (max-width:900px) {
		.places :global([data-slot='toggle-group-item']) {
			padding: 11px 8px;
			height: 110px;
		}
		.place b {
			font-size: 14px;
		}
		.place small {
			font-size: 12px;
		}
		.panel {
			padding: 17px 15px;
		}
	}
	@container earn (max-width:805px) {
		.workspace {
			grid-template-columns: 1fr;
		}
		.results {
			grid-column: 1;
			grid-row: 2;
		}
		.setup :global([data-slot='field-group']) {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 20px;
		}
		.setup > .between {
			margin-bottom: 8px;
		}
		.workspace {
			grid-template-rows: auto;
		}
		.buff {
			gap: 12px;
		}
	}
	@container earn (max-width:685px) {
		.places :global([data-slot='toggle-group']) {
			gap: 8px;
		}
		.places :global([data-slot='toggle-group-item']) {
			height: 90px;
			justify-content: center;
			border-radius: 12px;
		}
		.place {
			display: none;
		}
		.selected {
			top: 3px;
			left: 3px;
			width: 16px;
			height: 16px;
		}
		.selected :global(svg) {
			width: 12px;
		}
		.portrait {
			right: auto;
			top: 0;
			width: 77px;
			max-width: 115%;
		}
		.shade {
			background: linear-gradient(0deg, #08091efd, #0e0c2fb3 24%, transparent 65%);
		}
		.short {
			display: block;
			font-size: 13px;
			font-weight: 650;
			line-height: 1;
		}
		.places :global([data-state='on']) {
			box-shadow: 0 0 0 2px var(--button);
		}
		.places :global([data-state='on'] .short) {
			color: #f3ddff;
		}
	}
	@container earn (max-width:530px) {
		.setup :global([data-slot='field-group']) {
			display: flex;
			gap: 12px;
		}
		.panel {
			padding: 14px 16px;
		}
		.places :global([data-slot='toggle-group-item']) {
			height: 79px;
			padding: 8px 0;
		}
		.places :global([data-slot='toggle-group']) {
			gap: 6px;
		}
		.short {
			font-size: clamp(10px, 2.98cqw, 13px);
		}
		h2 {
			font-size: 18px;
		}
		.setup :global([data-slot='field']) {
			gap: 5px;
		}
		.difficulty :global(button) {
			min-height: 30px;
		}
		.time :global([data-slot='input-group']) {
			height: 42px;
		}
	}
</style>
