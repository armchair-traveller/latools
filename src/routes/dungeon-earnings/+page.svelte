<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page, type ReadonlyURL } from '$app/state';
	import { SvelteSet } from 'svelte/reactivity';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import LockKeyhole from '@lucide/svelte/icons/lock-keyhole';
	import Database from '@lucide/svelte/icons/database';
	import Check from '@lucide/svelte/icons/check';
	import CircleQuestion from '@lucide/svelte/icons/circle-question-mark';
	import Info from '@lucide/svelte/icons/info';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import ToolTitle from '#lib/components/tool-title.svelte';
	import * as Field from '#lib/components/ui/field/index.ts';
	import * as InputGroup from '#lib/components/ui/input-group/index.ts';
	import * as Select from '#lib/components/ui/select/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import { remember } from '#lib/library.svelte.ts';
	import { calculateDungeonEarnings, priceDungeonBuffs } from '#lib/dungeon-earnings.js';
	import { restoreOverrides, reviewPrices } from './prices.js';
	import Estimate from './estimate.svelte';
	import Breakdown from './breakdown.svelte';
	import PriceSheet from './price-sheet.svelte';
	import { amount, quantity, routeLabel } from './display';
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
		selectedBuffIds: string[];
		overrides: Record<string, string>;
	};

	// Dungeon bosses from the Global scenario objectives and the script portrait index.
	const portraits: Record<string, string> = {
		pleroma: '/npc/1331.png',
		emeraldia: '/npc/1401.png',
		'wings-of-icarus': '/npc/1428.png',
		'likimo-pelke': '/npc/1562.png'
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
	const dateFormatter = new Intl.DateTimeFormat('en-US', {
		year: 'numeric',
		month: 'short',
		day: 'numeric'
	});

	let selectedDungeonId = $state('pleroma');
	let difficulty = $state<Difficulty>('D5');
	let clearTimes = $state<Record<string, TimeInput>>({});
	let overrides = $state<Record<string, string>>({});
	let drafts = $state<Record<string, string>>({});
	let assumptionsOpen = $state(false);
	let expanded = $state(false);
	let tab = $state('hourly');
	let basis = $state('hour');
	let showTimeHelp = $state(false);
	let info: HTMLDetailsElement;
	let resetPending = $state(false);
	let hydrated = $state(false);
	let defaultDungeonId = $derived(
		data.catalog.dungeons.some((dungeon) => dungeon.id === 'pleroma')
			? 'pleroma'
			: (data.catalog.dungeons[0]?.id ?? '')
	);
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
	let profileKey = $derived(`${selectedDungeonId}:${difficulty}`);
	let selectedTime = $derived(clearTimes[profileKey] ?? emptyTime());
	let clearTime = $derived.by(() => parseClearTime(selectedTime));
	let timeError = $derived.by(() => getTimeError(selectedTime));
	let rewardItemsById = $derived(new Map(data.catalog.rewardItems.map((item) => [item.id, item])));
	let recipesById = $derived(new Map(data.catalog.serviceRecipes.map((recipe) => [recipe.id, recipe])));
	let buffsById = $derived(new Map(data.catalog.buffs.map((buff) => [buff.id, buff])));
	let editablePriceEntries = $derived(data.snapshot.prices.filter((price) => isPriceEditable(price)));
	let editablePriceIds = $derived(new Set(editablePriceEntries.map((price) => price.itemId)));
	let hasProvisionalServicePrice = $derived(
		selectedProfile?.serviceStrategyIds.some(
			(strategyId) => recipesById.get(strategyId)?.status === 'provisional'
		) ?? false
	);
	let hasProvisionalCustomerLockAssumptions = $derived(
		selectedProfile?.serviceStrategyIds.some(
			(strategyId) => (recipesById.get(strategyId)?.customerSuppliedSealLocks ?? 0) > 0
		) ?? false
	);
	let mechanicsIssues = $derived.by(() => {
		if (!selectedProfile) return ['The selected difficulty has no mechanics profile.'];
		const issues: string[] = [];
		for (const reward of selectedProfile.rewards) {
			const item = rewardItemsById.get(reward.itemId);
			const name = item?.name ?? reward.itemId;
			if (reward.yield.status === 'pending' || reward.yield.expectedPerClear === null) {
				issues.push(`${name}: expected yield is pending.`);
			}
			if (difficulty === 'D5' && reward.d5BonusEligible === null) {
				issues.push(`${name}: D5 material-bonus eligibility is pending.`);
			}
		}
		for (const strategyId of selectedProfile.serviceStrategyIds) {
			if (!recipesById.has(strategyId)) issues.push(`${strategyId}: service strategy is unavailable.`);
		}
		return issues;
	});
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
	let missingPriceEntries = $derived(
		data.snapshot.prices.filter((price) => isSelectedMissingPrice(price))
	);
	let selectedUnpricedBuffs = $derived(
		calculationBuffIds
			.map((buffId) => buffsById.get(buffId))
			.filter((buff): buff is Buff => Boolean(buff))
			.filter((buff) => isBuffUnpriced(buff))
	);
	let calculationAttempt = $derived.by(() => {
		if (!selectedDungeon || !selectedProfile || clearTime === null || review.blocking.length > 0) {
			return { result: null, error: null };
		}
		try {
			return {
				result: calculateDungeonEarnings({
					catalog: data.catalog,
					snapshot: data.snapshot,
					dungeonId: selectedDungeon.id,
					difficulty,
					clearTimeSeconds: clearTime,
					selectedBuffIds: calculationBuffIds,
					priceOverrides: validOverrideValues
				}),
				error: null
			};
		} catch {
			return {
				result: null,
				error: 'The selected setup could not be calculated from the maintained data.'
			};
		}
	});
	let calculation = $derived(calculationAttempt.result);
	let fullView = $derived(expanded && !!calculation);
	let invalidPriceName = $derived.by(() => {
		const first = editablePriceEntries.find((price) => price.itemId === review.blocking[0]);
		return first ? priceLabel(first) : 'this run';
	});
	let calculationError = $derived(
		timeError ??
			(review.blocking.length
				? 'Check the price for ' + invalidPriceName + '.'
				: calculationAttempt.error)
	);
	let snapshotDate = $derived(formatDate(data.snapshot.asOf));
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

	function showInfo() {
		info.open = true;
		info.querySelector('summary')?.focus();
		info.scrollIntoView({ block: 'start' });
	}

	function focusTime() {
		document.getElementById('clear-minutes')?.focus();
	}

	async function toggleExpanded() {
		expanded = !expanded;
		await tick();
		if (expanded) {
			document.getElementById('edit-run')?.focus({ preventScroll: true });
			document.getElementById('edit-run')?.scrollIntoView({ block: 'nearest' });
		} else {
			document.getElementById('dungeon-select')?.focus({ preventScroll: true });
			document.getElementById('dungeon-select')?.scrollIntoView({ block: 'nearest' });
		}
	}

	function isPriceEditable(price: PriceEntry): boolean {
		if (price.kind !== 'buff') return true;
		return data.catalog.buffs.some(
			(buff) =>
				(buff.priceItemId === price.itemId || buff.alternativePrice?.priceItemId === price.itemId) &&
				buff.priceEditable
		);
	}

	function hasResolvedPrice(itemId: string): boolean {
		if (Object.hasOwn(validOverrideValues, itemId)) return true;
		return data.snapshot.prices.some((price) => price.itemId === itemId && price.status === 'priced');
	}

	function isBuffUnpriced(buff: Buff): boolean {
		if (buff.priceMode === 'fixed-zero') return false;
		const directAvailable = buff.priceItemId ? hasResolvedPrice(buff.priceItemId) : false;
		const alternativeAvailable = buff.alternativePrice
			? hasResolvedPrice(buff.alternativePrice.priceItemId)
			: false;
		return !directAvailable && !alternativeAvailable;
	}

	function isSelectedMissingPrice(price: PriceEntry): boolean {
		if (
			!selectedPriceIds.has(price.itemId) ||
			price.status !== 'pending' ||
			Object.hasOwn(validOverrideValues, price.itemId)
		) {
			return false;
		}
		if (price.kind !== 'buff') return true;
		return calculationBuffIds
			.map((buffId) => buffsById.get(buffId))
			.filter((buff): buff is Buff => Boolean(buff))
			.filter(
				(buff) => buff.priceItemId === price.itemId || buff.alternativePrice?.priceItemId === price.itemId
			)
			.some((buff) => isBuffUnpriced(buff));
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
		expanded = false;
		resetPending = false;
	}

	afterNavigate(({ to, shallow }) => {
		if (hydrated && to && !shallow) loadProfile(to.url);
	});

	function changeProfile(id: string, mode: string) {
		if (mode !== 'D4' && mode !== 'D5') return;
		selectedDungeonId = id;
		difficulty = mode;
		if (!calculation) expanded = false;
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
				next = next.filter((buffId) => buffsById.get(buffId)?.exclusivityGroup !== buff.exclusivityGroup);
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
		selectedBuffIds = [...standardBuffIds];
	}

	function priceLabel(price: PriceEntry): string {
		if (price.kind === 'market') {
			const pricedRewards = data.catalog.rewardItems.filter(
				(item) => (item.marketPriceItemId ?? item.id) === price.itemId
			);
			if (pricedRewards.length === 1) return pricedRewards[0].name;
			if (price.itemId === 'wings-of-icarus-main-material') {
				return 'Wings of Icarus main materials';
			}
			if (price.itemId === 'rikimo-pelke-main-material') return 'Rikimo Pelke main materials';
			return price.itemId;
		}
		if (price.kind === 'service') {
			return (
				data.catalog.serviceRecipes.find((recipe) => recipe.customerPriceItemId === price.itemId)?.name ??
				price.itemId
			);
		}
		if (price.kind === 'cost') return price.itemId;
		return (
			data.catalog.buffs.find(
				(buff) => buff.priceItemId === price.itemId || buff.alternativePrice?.priceItemId === price.itemId
			)?.name ?? price.itemId
		);
	}

	function formatDate(value: string): string {
		const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
		if (!match) return value;
		return dateFormatter.format(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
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
		if (isRecord(value.overrides)) overrides = restoreOverrides(value.overrides, editablePriceIds);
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
		if (!calculation || calculation.perHour.directNetEly === null) {
			remember('dungeon', {
				title: calculationError ? 'Check setup' : calculation ? 'Review prices' : 'Add clear time',
				detail: selectedDungeon.name + ' ' + difficulty
			});
			return;
		}
		remember('dungeon', {
			title: (calculation.isLowerBound ? '≥' : '') + amount(calculation.perHour.directNetEly),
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

<ToolTitle>
	<button
		class="meta"
		onclick={() => {
			assumptionsOpen = true;
		}}
	>
		<Database size={15} /> Global prices · {snapshotDate}
	</button>
</ToolTitle>

{#snippet dungeonPicker(compact: boolean)}
	<Select.Root
		type="single"
		value={selectedDungeonId}
		onValueChange={(value) => changeProfile(value, difficulty)}
	>
		<Select.Trigger
			role="combobox" id={compact ? 'compact-select' : 'dungeon-select'}
			aria-label={selectedDungeon?'Dungeon · '+selectedDungeon.name+' '+(compact?difficulty:selectedDungeon.requirement.label):'Select a dungeon'}
		>
			{#if selectedDungeon}
				{#if compact}
					<img src={portraits[selectedDungeonId] ?? selectedDungeon.image} class="portrait" alt="" />
					<b>{selectedDungeon.name} {difficulty}</b>
				{:else}
					<span class="scene" data-dungeon={selectedDungeonId}></span>
					{#if selectedDungeonId === 'pleroma'}
						<span class="boss"></span>
					{:else if portraits[selectedDungeonId]}
						<img
							class="other-boss"
							data-dungeon={selectedDungeonId}
							src={portraits[selectedDungeonId]}
							alt=""
						/>
					{/if}
					<span class="place"
						><b>{selectedDungeon.name}</b><small>{selectedDungeon.requirement.label}</small></span
					>
				{/if}
			{:else}
				Select a dungeon
			{/if}
		</Select.Trigger>
		<Select.Content aria-label="Supported dungeons" class="min-w-60">
			<Select.Group>
				<Select.Label>Supported dungeons</Select.Label>
				{#each data.catalog.dungeons as dungeon (dungeon.id)}
					<Select.Item value={dungeon.id} label={dungeon.name}>
						<img class="thumb" src={portraits[dungeon.id] ?? dungeon.image} alt="" />
						<span class="entry">
							<b>{dungeon.name}</b>
							<small>{dungeon.requirement.label}</small>
						</span>
					</Select.Item>
				{/each}
			</Select.Group>
		</Select.Content>
	</Select.Root>
{/snippet}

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

{#snippet setup()}
	<section class="setup">
		<div class="between">
			<h2>Run setup</h2>
			<button
				class="reset"
				aria-label="Reset setup"
				onclick={() => {
					resetPending = !resetPending;
				}}
			>
				<RotateCcw size={16} /> Reset
			</button>
		</div>
		{#if resetPending}
			<div class="confirm">
				<p>Clear all saved times and restore the default buffs? Custom prices stay in place.</p>
				<button
					onclick={() => {
						resetPending = false;
					}}>Cancel</button
				>
				<button onclick={resetSetup}>Reset setup</button>
			</div>
		{/if}
		<div class="where">{@render dungeonPicker(false)}</div>
		<div class="numbers">
			<Field.Field>
				<span id="difficulty-label">Difficulty</span>
				<ToggleGroup.Root
					type="single"
					spacing={1}
					aria-labelledby="difficulty-label"
					bind:value={() => difficulty, (mode) => changeProfile(selectedDungeonId, mode)}
				>
					<ToggleGroup.Item value="D4" aria-label="Difficulty 4">D4</ToggleGroup.Item>
					<ToggleGroup.Item value="D5" aria-label="Difficulty 5">D5</ToggleGroup.Item>
				</ToggleGroup.Root>
			</Field.Field>
			<Field.Field data-invalid={!!timeError}>
				<div class="time-head">
					<span id="time-title">Clear time</span>
					<button
						aria-label="About clear time"
						aria-expanded={showTimeHelp}
						onclick={() => {
							showTimeHelp = !showTimeHelp;
						}}
					>
						<CircleQuestion size={15} />
					</button>
				</div>
				<div role="group" aria-labelledby="time-title" class="time">
					{@render timeField('minutes')}
					{@render timeField('seconds')}
				</div>
			</Field.Field>
		</div>
		<p id="clear-hint" class={['hint', { invalid: !!timeError }]}>
			{timeError ?? 'Include loading and reset time.'}
		</p>
		{#if showTimeHelp}
			<p class="hint">
				Time one full cycle, from entry to the next entry, with your selected buffs. Times are saved
				separately for each dungeon and difficulty.
			</p>
		{/if}
	</section>
{/snippet}

{#snippet buffs()}
	<section class="buffs">
		<h2 class="between">Universal buffs <small>{amount(sumCosts(calculationBuffIds))} Ely/h</small></h2>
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
								onchange={() => {
									selectedBuffIds = selectedBuffIds.filter(
										(id) => !section.buffs.some((buff) => buff.id === id)
									);
								}}
							/>
							None
						</label>
					</div>
				{/if}
				{#each section.buffs as buff (buff.id)}
					{const chosen = $derived(selectedBuffIds.includes(buff.id))}
					<label
						class={['buff', { chosen, optional: !section.exclusive }]}
						title={(buff.description ? buff.description + ' · ' : '') +
							quantity(buff.durationSeconds / 60) +
							' min · ' +
							buffPriceLabel(buff)}
					>
						<span class="tick">
							<input
								id={'buff-' + buff.id}
								type={section.exclusive ? 'radio' : 'checkbox'}
								name={section.id}
								checked={chosen}
								value={buff.id}
								aria-label={'Use ' + buff.name}
								onchange={(event) => setBuff(buff, event.currentTarget.checked)}
							/>
							{#if !section.exclusive && chosen}<Check size={14} strokeWidth={3} />{/if}
						</span>
						<img src={buff.icon} alt="" />
						<span>{buff.name}</span>
						<small>{amount(buffCosts.get(buff.id) ?? null)}</small>
					</label>
				{/each}
			</Field.Set>
		{/each}
		<details class="baseline">
			<summary>
				<LockKeyhole size={15} />
				{essentialBuffs.length} essentials included <ChevronDown size={16} />
				<small>{amount(sumCosts(essentialBuffs.map((buff) => buff.id)))}</small>
			</summary>
			{#each essentialBuffs as buff (buff.id)}
				<div class="buff essential">
					<img src={buff.icon} alt="" />
					<span
						>{buff.name}<small>{buffPriceLabel(buff)} · {quantity(buff.durationSeconds / 60)} min</small
						></span
					>
					<small>{amount(buffCosts.get(buff.id) ?? null)}</small>
				</div>
			{/each}
		</details>
	</section>
	<button
		class="more"
		onclick={() => {
			assumptionsOpen = true;
		}}
	>
		<SlidersHorizontal size={17} /> Price assumptions
		{#if review.invalid.length}<small class="invalid">{review.invalid.length} unsaved</small
			>{:else if overrideCount > 0}<small>{overrideCount} custom</small>{/if}
		<ChevronRight size={15} />
	</button>
{/snippet}

<div class="earnings">
	<div class={['calculator', { wide: fullView }]}>
		{#if fullView}
			<div class="strip">
				<div class="compact">{@render dungeonPicker(true)}</div>
				<span class="duration">{timeLabel}</span>
				{#if calculation}
					<small>{quantity(calculation.clearsPerHour)} clears/h</small>
					<div class="strip-totals">
						<span>Direct <b>{amount(calculation.perHour.directNetEly)}</b></span>
						<span>Service-first <b>{amount(calculation.perHour.potentialNetEly)}</b></span>
						Ely/h
					</div>
				{/if}
				<button id="edit-run" onclick={toggleExpanded} title="Edit run" aria-label="Edit run"
					><SlidersHorizontal size={16} /> <span>Edit run</span></button
				>
			</div>
		{:else}
			<div class="controls">
				{@render setup()}
				{@render buffs()}
			</div>
		{/if}
		<div class="output">
			{#if !fullView}
				<Estimate
					{calculation}
					error={calculationError}
					{snapshotDate}
					provisionalPrice={hasProvisionalServicePrice}
					provisionalLocks={hasProvisionalCustomerLockAssumptions}
					showPrices={() => {
						assumptionsOpen = true;
					}}
					priceError={!!review.blocking.length}
					{focusTime}
					{showInfo}
				/>
			{/if}
			{#if mechanicsIssues.length || missingPriceEntries.length || calculation?.isLowerBound}
				<div class="issues" role="status">
					{#if mechanicsIssues.length || calculation?.isLowerBound}
						<b
							>{calculation?.estimateState === 'lower-bound'
								? 'Known lower bound'
								: 'Income data incomplete'}</b
						>
						<p>Missing yields and unpriced income are excluded from the estimate.</p>
						{#each mechanicsIssues as issue (issue)}<p>{issue}</p>{/each}
					{/if}
					{#if missingPriceEntries.length}
						{#if selectedUnpricedBuffs.length}
							<b>A selected buff needs a price</b>
							<p>Net Ely/h is unavailable until each selected buff has a price.</p>
						{/if}
						<p>{missingPriceEntries.map(priceLabel).join(' · ')}</p>
						<button
							onclick={() => {
								assumptionsOpen = true;
							}}>Review prices</button
						>
					{/if}
				</div>
			{/if}
			{#if calculation}
				<Breakdown
					bind:tab
					bind:basis
					{calculation}
					feeRate={data.catalog.market.feeRate}
					expanded={fullView}
					{toggleExpanded}
					provisionalPrice={hasProvisionalServicePrice}
					provisionalLocks={hasProvisionalCustomerLockAssumptions}
				/>
			{:else if selectedProfile}
				<section class="preview">
					<div class="between">
						<h2>Expected rewards</h2>
						<small>{selectedDungeon.name} · {difficulty}</small>
					</div>
					<table>
						<caption class="sr-only">Expected quantities for one clear</caption>
						<thead><tr><th>Reward</th><th>Route</th><th>Per clear</th></tr></thead>
						<tbody>
							{#each selectedProfile.rewards as reward (reward.itemId)}
								{const item = $derived(rewardItemsById.get(reward.itemId))}
								<tr>
									<th scope="row">{item?.name ?? reward.itemId}</th>
									<td
										><span class={{ market: item?.route === 'market' }}
											>{routeLabel(item?.route ?? 'pending')}</span
										></td
									>
									<td>
										{#if difficulty === 'D5' && reward.d5BonusEligible !== false}
											{reward.d5BonusEligible ? 'See estimate' : 'Pending'}
										{:else}
											{quantity(reward.yield.expectedPerClear)}
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
					<p>
						<Info size={17} />Averages assume capped item drop rate. Your clear time determines hourly
						earnings.
					</p>
				</section>
			{/if}
		</div>
	</div>
	<details class="info" bind:this={info}>
		<summary><Info size={16} /> How estimates work <ChevronDown size={16} /></summary>
		<div class="explanation">
			<div>
				<h3>Direct market</h3>
				<p>
					Sell all tradable rewards at Global prices from {snapshotDate}, or use your custom prices. Each
					sale deducts the {quantity(data.catalog.market.feeRate * 100)}% market fee and any material
					conversion cost.
				</p>
			</div>
			<div>
				<h3>Potential service-first</h3>
				<p>
					Reserve materials for upgrades, then sell the rest. You pay NPC upgrade costs. The customer
					supplies equipment and Seal Locks. Finding buyers, sell-through time and enchanting profit are
					excluded.
				</p>
			</div>
			<div>
				<h3>Universal buffs</h3>
				<p>
					Both estimates subtract hourly buff costs and assume capped item drop rate. Advanced Premium
					Syrup uses the cheaper of its direct price or two Premium Syrups.
				</p>
			</div>
		</div>
		<h3>Buff guide</h3>
		<div class="explanation">
			{#each [...optionalBuffsInDisplayOrder, ...essentialBuffs] as buff (buff.id)}
				<div>
					<h4><img src={buff.icon} alt="" />{buff.name}</h4>
					<small
						>{buff.essential ? 'Essential' : buff.standardPreset ? 'Standard preset' : 'Optional'} · {quantity(
							buff.durationSeconds / 60
						)} min · {buffPriceLabel(buff)}</small
					>
					<p>{buff.description}</p>
				</div>
			{/each}
		</div>
		<h3>Sources</h3>
		<div class="links">
			{#each data.catalog.sources as source (source.id)}
				{#if source.url}
					<a href={source.url} target="_blank" rel="noreferrer"
						>{source.title} <ExternalLink size={14} /></a
					>
				{/if}
			{/each}
		</div>
	</details>
</div>

<PriceSheet
	bind:open={assumptionsOpen}
	bind:overrides
	bind:drafts
	{snapshotDate}
	prices={editablePriceEntries}
	{priceLabel}
	selected={selectedPriceIds}
	invalid={review.invalid}
	missing={missingPriceEntries.map((price) => price.itemId)}
/>

<style>
	.earnings {
		container: earnings / inline-size;
	}
	.calculator {
		display: grid;
		grid-template-columns: minmax(340px, 36%) minmax(0, 1fr);
		align-items: start;
		gap: 22px;
	}
	.output {
		display: grid;
		gap: 20px;
		min-width: 0;
	}
	.controls,
	.strip,
	.issues,
	.preview {
		background: var(--ui);
		border: 1px solid var(--panel-stroke);
		border-radius: 17px;
		min-width: 0;
	}
	.preview {
		padding: 23px;
	}
	.preview .between {
		flex-wrap: wrap;
	}
	.preview table {
		width: 100%;
		margin-top: 14px;
		text-align: left;
		font-size: 0.9375rem;
	}
	.preview th,
	.preview td {
		border-bottom: 1px solid var(--line);
		height: 64px;
		padding: 8px 12px 8px 0;
		font-weight: 530;
	}
	.preview th:last-child,
	.preview td:last-child {
		padding-right: 0;
		text-align: right;
		white-space: nowrap;
	}
	.preview thead th {
		color: var(--muted);
		height: 48px;
		font-size: 0.875rem;
	}
	.preview td span {
		display: inline-block;
		font-size: 0.8125rem;
		color: var(--lit);
		background: var(--shade);
		padding: 4px 9px;
		border-radius: 6px;
	}
	.preview .market {
		color: var(--ice);
		background: color-mix(in srgb, var(--ice) 15%, var(--ui));
	}
	.preview p {
		display: flex;
		gap: 9px;
		align-items: center;
		color: var(--soft);
		background: var(--subtle);
		padding: 12px 15px;
		border-radius: 9px;
		font-size: 0.875rem;
		margin-top: 20px;
	}
	.preview :global(svg) {
		flex: none;
	}
	.controls {
		container-type: inline-size;
	}
	.meta,
	.reset,
	.time-head,
	.time,
	.between,
	.none,
	.buff,
	.more,
	summary,
	.strip,
	.strip-totals,
	#edit-run,
	h4,
	.links a {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.meta {
		font-size: 0.875rem;
		color: var(--soft);
		min-height: 38px;
	}
	.meta:hover {
		color: var(--lit);
	}
	h2 {
		font-size: 1.1875rem;
		letter-spacing: -0.035em;
		font-weight: 670;
		line-height: 1.15;
	}
	small {
		font-size: 0.875rem;
		color: var(--soft);
	}
	.between {
		justify-content: space-between;
	}
	.setup {
		padding: 21px 23px;
	}
	.reset {
		font-size: 0.875rem;
		font-weight: 540;
		color: var(--lit);
		gap: 8px;
		padding: 7px;
		margin: -7px -7px -7px 0;
		border-radius: 7px;
	}
	.reset:hover,
	.more:hover,
	summary:hover,
	.buff:is(label):hover,
	.none:hover,
	#edit-run:hover {
		color: var(--ink);
		background-color: var(--hover);
	}
	.where {
		margin: 19px 0 16px;
	}
	.where :global([data-slot='select-trigger']) {
		position: relative;
		isolation: isolate;
		height: 78px;
		width: 100%;
		border-radius: 12px;
		padding: 0 13px 0 16px;
		overflow: hidden;
		text-align: left;
		border: 1px solid #54577e;
		color: #faf9ff;
		background: #272451;
	}
	.where :global([data-slot='select-trigger']:hover) {
		border-color: #a091e0;
	}
	.where :global([data-slot='select-trigger'] svg) {
		width: 29px;
		height: 29px;
		padding: 6px;
		color: #e9e5ff;
		background: #161a36bf;
		border-radius: 9px;
	}
	.scene {
		position: absolute;
		inset: 0;
		z-index: -1;
		background:
			linear-gradient(90deg, #262451 5%, #272451aa 48%, #20234624),
			url(/art/bg_map4.jpg) 68% 12%/248% auto;
	}
	.scene[data-dungeon='emeraldia'] {
		filter: hue-rotate(-94deg);
	}
	.scene[data-dungeon='wings-of-icarus'] {
		filter: hue-rotate(65deg);
	}
	.scene[data-dungeon='likimo-pelke'] {
		filter: hue-rotate(35deg);
	}
	.other-boss {
		position: absolute;
		width: min(35%, 105px);
		right: 14%;
		top: -7%;
		z-index: -1;
		filter: drop-shadow(0 0 6px #110a2555);
	}
	.other-boss[data-dungeon='emeraldia'] {
		right: 12%;
		top: -6%;
	}
	.other-boss[data-dungeon='wings-of-icarus'] {
		width: min(36%, 112px);
		top: -15%;
		right: 17%;
	}
	.boss {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 52%;
		right: 0;
		z-index: -1;
		background: url(/art/bg_boss3.jpg) 77% 23%/330% auto;
		mask-image: linear-gradient(90deg, transparent, black 30% 70%, transparent);
	}
	.place b {
		display: block;
		font-size: 1.1875rem;
		line-height: 1.4;
		font-weight: 750;
	}
	.place small {
		display: block;
		margin-top: 3px;
		color: #d2d6ef;
	}
	.entry {
		display: grid;
		gap: 2px;
		margin-block: 3px;
	}
	.entry small {
		font-size: 0.8125rem;
	}
	.thumb {
		width: 44px;
		height: 44px;
		background: #394271;
		object-fit: cover;
		border-radius: 7px;
	}
	.numbers {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.15fr);
		gap: 15px;
		font-size: 0.875rem;
		font-weight: 540;
		color: color-mix(in srgb, var(--ink) 70%, var(--soft));
	}
	.numbers :global([data-slot='field']) {
		gap: 7px;
		min-width: 0;
	}
	.time-head {
		gap: 4px;
	}
	.time-head button {
		padding: 5px;
		margin: -5px;
		margin-left: -3px;
		color: var(--muted);
	}
	.time-head button:hover {
		color: var(--lit);
	}
	.time {
		gap: 7px;
		min-width: 0;
	}
	.time :global([data-slot='input-group']),
	.numbers :global([data-slot='toggle-group']) {
		height: 44px;
		border-radius: 9px;
		background: var(--field);
		border: 1px solid var(--control);
	}
	.numbers :global([data-slot='toggle-group']) {
		padding: 3px;
		width: 100%;
	}
	.numbers :global([data-slot='toggle-group-item']) {
		flex: 1;
		height: 100%;
		border-radius: 6px;
		font-size: 0.9375rem;
		min-width: 0;
	}
	.numbers :global([data-state='on']) {
		background: linear-gradient(#605095, #514282);
		color: #f4ecff;
		font-weight: 640;
		box-shadow: inset 0 0 0 1px #806abe;
	}
	.time :global(input) {
		height: 100%;
		padding: 0 0 0 11px;
		font-size: 1.0625rem;
		color: var(--ink);
	}
	.time :global([data-slot='input-group-addon']) {
		padding-inline: 2px 11px;
		font-size: 0.8125rem;
		color: var(--soft);
		font-weight: 460;
	}
	.time :global([data-slot='input-group']:has([aria-invalid='true'])) {
		border-color: var(--negative);
	}
	.time :global([data-slot='input-group']:focus-within) {
		border-color: var(--lit);
	}
	.hint {
		display: block;
		font-size: 0.8125rem;
		margin-top: 12px;
		color: var(--soft);
	}
	.invalid {
		color: var(--negative);
	}
	.confirm,
	.issues {
		padding: 12px;
		font-size: 0.875rem;
		color: var(--soft);
		background: var(--subtle);
		margin-top: 14px;
		border-radius: 10px;
	}
	.confirm button,
	.issues button {
		padding-block: 6px;
		margin-right: 12px;
		margin-top: 6px;
		color: var(--lit);
		font-weight: 620;
	}
	.confirm button:hover,
	.issues button:hover {
		text-decoration: underline;
	}
	.issues {
		margin: 0;
		padding: 16px 18px;
	}
	.issues p + b {
		margin-top: 12px;
	}
	.issues p + p {
		margin-top: 5px;
	}
	.issues b {
		display: block;
		margin-bottom: 4px;
		color: var(--warm);
	}
	.buffs {
		padding: 19px 23px 8px;
		border-block: 1px solid var(--line);
	}
	.buffs h2 small {
		font-weight: 630;
		color: var(--lit);
		letter-spacing: -0.01em;
	}
	.grouping {
		margin: 16px 0 4px;
		font-size: 0.875rem;
		font-weight: 630;
	}
	.none {
		font-size: 0.8125rem;
		font-weight: 460;
		color: var(--soft);
		gap: 6px;
		padding: 5px 7px;
		margin: -5px -7px -5px 0;
		border-radius: 6px;
	}
	label,
	label input {
		cursor: pointer;
	}
	.buff,
	.baseline summary {
		min-height: 42px;
		font-size: 0.875rem;
		gap: 11px;
		font-weight: 550;
		color: var(--soft);
		border-radius: 7px;
	}
	.buff {
		padding: 4px 6px;
		margin-inline: -6px;
		overflow-wrap: anywhere;
	}
	.buff img,
	h4 img {
		width: 25px;
		height: 25px;
		image-rendering: pixelated;
		flex: none;
	}
	.chosen {
		color: var(--ink);
	}
	.buff > small,
	.baseline small,
	.more small {
		margin-left: auto;
		flex: none;
	}
	.tick {
		display: grid;
		flex: none;
		place-items: center;
		position: relative;
	}
	.tick :global(svg) {
		position: absolute;
		color: var(--on-button);
		pointer-events: none;
	}
	.buff input,
	.none input {
		appearance: none;
		width: 17px;
		height: 17px;
		flex: none;
		border: 1px solid var(--dim);
		background: var(--field);
		border-radius: 50%;
	}
	.none input {
		height: 16px;
		width: 16px;
	}
	.buff input:checked,
	.none input:checked {
		background: var(--button);
		border: 2px solid var(--button);
		box-shadow: inset 0 0 0 3px var(--ui);
	}
	.buff input[type='checkbox'] {
		border-radius: 5px;
		box-shadow: none;
	}
	.optional,
	.baseline {
		margin-top: 8px;
		border-top: 1px solid var(--line);
		border-radius: 0;
	}
	.optional {
		padding-top: 9px;
		min-height: 49px;
	}
	.baseline summary {
		min-height: 49px;
	}
	.baseline summary :global(svg:first-child) {
		margin-right: 7px;
		flex: none;
	}
	.essential {
		color: var(--ink);
	}
	.essential span small {
		display: block;
		font-size: 0.8125rem;
		font-weight: 490;
	}
	.more {
		height: 60px;
		padding: 0 23px;
		font-size: 0.9375rem;
		font-weight: 590;
		width: 100%;
		border-radius: 0 0 16px 16px;
	}
	.more :global(svg:last-child) {
		margin-left: auto;
	}
	.more small.invalid {
		color: var(--negative);
	}
	.more small {
		color: var(--lit);
		font-size: 0.8125rem;
	}
	.calculator.wide {
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
	}
	.strip {
		padding: 10px 18px 10px 10px;
		gap: 17px;
		flex-wrap: wrap;
	}
	.compact :global([data-slot='select-trigger']) {
		gap: 10px;
		border: none;
		background: transparent;
		padding: 0;
		height: auto;
		font-size: 1rem;
	}
	.portrait {
		width: 49px;
		height: 49px;
		margin-right: 6px;
		background: #394271;
		object-fit: cover;
		border-radius: 10px;
	}
	.duration {
		padding-left: 21px;
		border-left: 1px solid var(--control);
		word-break: break-all;
	}
	.strip-totals {
		gap: 19px;
		font-size: 0.875rem;
		margin-left: auto;
		flex-wrap: wrap;
	}
	.strip-totals b {
		color: var(--lit);
		font-size: 1.0625rem;
		margin-left: 6px;
	}
	.strip-totals span:last-child b {
		color: var(--ice);
	}
	#edit-run {
		padding: 8px 13px;
		font-size: 0.875rem;
		border-radius: 9px;
		border: 1px solid var(--control);
	}
	.info {
		margin-top: 16px;
		color: var(--soft);
		font-size: 0.875rem;
	}
	.info summary {
		padding: 9px 0;
		width: fit-content;
		border-radius: 8px;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	details[open] summary :global(svg:last-of-type) {
		transform: rotate(180deg);
	}
	.explanation,
	.links {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
		gap: 18px;
		margin: 16px 0 22px;
	}
	.info h3,
	.info h4 {
		color: var(--ink);
		font-size: 1rem;
		padding: 3px 0;
		font-weight: 620;
	}
	.info h4 {
		font-size: 0.9375rem;
	}
	.info p {
		margin-top: 5px;
		line-height: 1.5;
	}
	.info small,
	.links a {
		color: var(--lit);
	}
	.links a:hover {
		text-decoration: underline;
	}
	.links :global(svg) {
		flex: none;
	}
	@media (max-height: 850px) and (min-width: 761px) {
		.calculator {
			grid-template-columns: minmax(330px, 38%) minmax(0, 1fr);
		}
		.output {
			gap: 16px;
		}
		.setup {
			padding: 13px 17px;
		}
		.where {
			margin-block: 10px;
		}
		.where :global([data-slot='select-trigger']) {
			height: 64px;
		}
		.hint {
			margin-top: 6px;
		}
		.buffs {
			padding: 12px 17px 2px;
		}
		.buff {
			min-height: 36px;
		}
		.grouping {
			margin-top: 11px;
		}
		.optional,
		.baseline,
		.baseline summary {
			margin-top: 3px;
			min-height: 40px;
		}
		.more {
			height: 48px;
			padding-inline: 17px;
		}
	}
	@container earnings (max-width: 940px) {
		.calculator {
			gap: 14px;
		}
		.strip {
			gap: 12px;
		}
		.strip-totals {
			gap: 12px;
		}
		#edit-run span {
			display: none;
		}
	}
	@container earnings (max-width: 770px) {
		.calculator,
		.calculator.wide {
			display: flex;
			flex-direction: column;
			gap: 10px;
			align-items: stretch;
		}
		.controls,
		.output {
			display: contents;
		}
		.setup,
		.buffs,
		.more {
			border: 1px solid var(--panel-stroke);
			background: var(--ui);
			border-radius: 14px;
			padding: 12px 15px;
		}
		.more {
			height: 50px;
		}
		.buffs {
			padding-bottom: 4px;
		}
		.strip {
			padding: 8px 13px;
			gap: 10px;
			font-size: 0.875rem;
		}
		.strip-totals {
			font-size: 0.8125rem;
			width: 100%;
			justify-content: space-between;
			gap: 7px;
			border-top: 1px solid var(--line);
			padding-top: 8px;
			order: 2;
		}
		.strip-totals b {
			margin-left: 3px;
		}
		.compact :global([data-slot='select-trigger']) {
			gap: 5px;
			font-size: 0.875rem;
		}
		.portrait {
			width: 34px;
			height: 34px;
			margin-right: 0;
		}
		.duration {
			padding-left: 12px;
		}
		#edit-run {
			padding: 7px;
			margin-left: auto;
		}
	}
	@container earnings (max-width: 490px) {
		.strip {
			gap: 7px;
		}
		.strip > small {
			display: none;
		}
		.strip-totals {
			display: grid;
			grid-template-columns: 1fr 1.4fr auto;
		}
		.strip-totals span {
			text-align: left;
		}
		.strip-totals b {
			display: inline-block;
		}
		.preview {
			padding: 15px;
			border-radius: 14px;
		}
		.preview h2 {
			font-size: 1rem;
		}
		.preview small {
			font-size: 0.8125rem;
		}
		.preview td,
		.preview th,
		.preview thead th {
			font-size: 0.8125rem;
			padding-right: 8px;
		}
		.preview td span {
			font-size: 0.75rem;
			padding: 3px 6px;
		}
		.preview p {
			font-size: 0.8125rem;
			margin-top: 12px;
			padding: 11px;
		}
	}
	@container earnings (max-width: 344px) {
		.strip-totals b {
			display: block;
			margin: 0;
		}
		.strip .portrait {
			width: 27px;
			height: 27px;
		}
		.compact :global([data-slot='select-trigger']) {
			gap: 2px;
			font-size: 0.8125rem;
		}
		.duration {
			padding-left: 6px;
		}
	}
	@media (max-width: 760px) {
		.meta {
			display: none;
		}
		.calculator.wide {
			gap: 14px;
		}
		h2 {
			font-size: 1.125rem;
		}
		.where {
			margin: 10px 0;
		}
		.where :global([data-slot='select-trigger']) {
			height: 61px;
		}
		.place b {
			font-size: 1.0625rem;
		}
		.place small {
			margin: 0;
			font-size: 0.8125rem;
		}
		.numbers {
			gap: 11px;
		}
		.numbers :global([data-slot='field']) {
			gap: 5px;
		}
		.time :global([data-slot='input-group']),
		.numbers :global([data-slot='toggle-group']) {
			height: 39px;
		}
		.hint {
			margin-top: 7px;
			font-size: 0.8125rem;
		}
		.buffs h2 small {
			font-size: 0.8125rem;
		}
		.buff,
		.optional {
			min-height: 39px;
			gap: 9px;
		}
		.grouping {
			margin: 9px 0 1px;
		}
		.baseline summary {
			min-height: 44px;
		}
		.baseline,
		.optional {
			margin-top: 3px;
		}
		.optional {
			padding-top: 4px;
		}
	}
	@media (max-width: 365px) {
		.buff,
		.baseline summary {
			gap: 6px;
			font-size: 0.8125rem;
		}
		.numbers {
			gap: 7px;
		}
		.time :global(input) {
			padding-left: 7px;
		}
		.time :global([data-slot='input-group-addon']) {
			padding-right: 7px;
		}
	}
</style>
