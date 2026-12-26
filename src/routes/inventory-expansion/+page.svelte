<script lang="ts">
	import { page } from '$app/state';
	import ToolTitle from '#lib/components/tool-title.svelte';
	import { remember } from '#lib/library.svelte.ts';
	import { onMount } from 'svelte';

	import CheckCheckIcon from '@lucide/svelte/icons/check-check';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import InfoIcon from '@lucide/svelte/icons/info';
	import SearchIcon from '@lucide/svelte/icons/search';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Switch } from '#lib/components/ui/switch/index.ts';
	import * as Alert from '#lib/components/ui/alert/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import * as Empty from '#lib/components/ui/empty/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import snapshot from '#lib/data/inventory-expansion.json';
	import {
		bagLabels,
		filterInventoryEntries,
		inventorySources,
		inventoryStorageKey,
		inventoryTypes,
		readInventoryProgress,
		totalInventorySlots,
		type BagType,
		type InventoryEntry,
		type InventorySource
	} from '#lib/inventory-expansion.js';

	const entries = snapshot.entries as InventoryEntry[];
	const bagOrder: BagType[] = ['all', 'equipment', 'consumables', 'etc', 'event', 'storage'];
	let source = $derived<InventorySource>(
		inventorySources.find((s) => s.id === page.url.searchParams.get('source'))?.id ?? 'guide'
	);
	let query = $state('');
	let hideCompleted = $state(false);
	let completed = $state<string[]>([]);
	let previous = $state<string[] | null>(null);
	let storageReady = $state(false);
	let storageError = $state(false);
	let announcement = $state('');
	let activeSource = $derived(inventorySources.find((entry) => entry.id === source)!);
	let sourceEntries = $derived(entries.filter((entry) => entry.source === source));
	let completedSet = $derived(new Set(completed));
	let checkedEntries = $derived(sourceEntries.filter((entry) => completedSet.has(entry.id)));
	let availableSlots = $derived(totalInventorySlots(sourceEntries));
	let checkedSlots = $derived(totalInventorySlots(checkedEntries));
	let visibleEntries = $derived(
		filterInventoryEntries(entries, { source, query, hideCompleted, completed })
	);
	let groups = $derived(
		source === 'guide'
			? bagOrder
					.map((type) => ({
						id: type,
						title: `${bagLabels[type]} bags`,
						entries: visibleEntries.filter((entry) => entry.rewards[type])
					}))
					.filter((group) => group.entries.length)
			: [{ id: source, title: activeSource.label, entries: visibleEntries }]
	);
	let progress = $derived(Math.round((checkedEntries.length / sourceEntries.length) * 100));

	onMount(() => {
		try {
			completed = readInventoryProgress(localStorage.getItem(inventoryStorageKey), entries);
		} catch {
			storageError = true;
		}
		storageReady = true;
	});

	$effect(() => {
		if (storageReady)
			remember('inventory-expansion', {
				title: String(completed.length),
				unit: '/ ' + entries.length + ' sources',
				href: '/inventory-expansion?source=' + source,
				detail: completed.length + ' of ' + entries.length + ' sources complete',
				progress: (completed.length / entries.length) * 100
			});
	});

	function persist(next: string[]) {
		completed = next;
		try {
			localStorage.setItem(inventoryStorageKey, JSON.stringify({ version: 1, completed: next }));
			storageError = false;
		} catch {
			storageError = true;
		}
	}

	function setCompleted(ids: string[], checked: boolean) {
		previous = [...completed];
		const changed = new Set(ids);
		persist(
			checked ? [...new Set([...completed, ...ids])] : completed.filter((id) => !changed.has(id))
		);
		announcement = `${ids.length} ${ids.length === 1 ? 'source' : 'sources'} marked ${checked ? 'complete' : 'incomplete'}.`;
	}

	function undo() {
		if (!previous) return;
		persist(previous);
		previous = null;
		announcement = 'Last checklist change undone.';
	}

	function selectSource(value: string) {
		if (inventorySources.some((entry) => entry.id === value)) source = value as InventorySource;
	}

	function rewardList(entry: InventoryEntry) {
		return bagOrder
			.filter((type) => entry.rewards[type])
			.map((type) => ({ type, count: entry.rewards[type]! }));
	}
</script>

<svelte:head>
	<title>Inventory Expansion · LaTale Tools</title>
	<meta
		name="description"
		content="Find LaTale inventory expansion bags in English. Track guidebook, story, dungeon, Burning 4000, and event rewards with a saved checklist."
	/>
	<meta property="og:title" content="Inventory Expansion · LaTale Tools" />
	<meta
		property="og:description"
		content="Make room for your next adventure. An English inventory bag guide with search, slot totals, and saved progress."
	/>
</svelte:head>

<div class="tool-space inventory-page">
	<ToolTitle>
		<div class="reference">
			<span>{entries.length} sources</span><a
				href={snapshot.sourceUrl}
				target="_blank"
				rel="noreferrer"
			>
				Wiki reference <ExternalLinkIcon size={15} />
			</a>
		</div>
	</ToolTitle>

	<section class="checklist" aria-labelledby="checklist-title">
		<div class="section-heading">
			<div>
				<h2 id="checklist-title">Reward checklist <i class="sheen" aria-hidden="true"></i></h2>
			</div>
			<p class="save-status" role="status">
				{storageError
					? 'Browser saving unavailable. Changes last until you leave this page.'
					: storageReady
						? 'Progress saved on this device'
						: 'Loading saved progress…'}
			</p>
		</div>

		<div class="source-picker">
			<ToggleGroup.Root
				type="single"
				bind:value={() => source, selectSource}
				variant="outline"
				spacing={2}
				class="flex-wrap"
				aria-label="Reward source"
			>
				{#each inventorySources as option (option.id)}
					<ToggleGroup.Item value={option.id}>{option.label}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>

		<div class="progress-panel sf-highlight">
			<div class="progress-heading">
				<div>
					<h3><img src="/npc/1373.png" alt="" width="45" height="45" />{activeSource.label}</h3>
					<p>{activeSource.description}</p>
				</div>
				<p class="progress-count">
					<strong>{checkedEntries.length}</strong> / {sourceEntries.length}<span>
						sources completed
					</span>
				</p>
			</div>
			<progress
				value={checkedEntries.length}
				max={sourceEntries.length}
				aria-label={`${activeSource.label} completion`}
			>
				{progress}%
			</progress>
			<div class="slot-totals" role="group" aria-label="Slots from checked rewards in this source">
				{#each inventoryTypes as inventory (inventory.id)}
					<div>
						<p>{inventory.label}</p>
						<strong>
							+{checkedSlots[inventory.id]} <span>/ {availableSlots[inventory.id]}</span>
						</strong>
					</div>
				{/each}
			</div>
			<p class="totals-note">
				Totals are for {activeSource.label.toLowerCase()} rewards, before inventory limits. Check a source
				after collecting all its listed bags.
			</p>
		</div>

		{#if source === 'limited' || source === 'burning'}
			<Alert.Root>
				<InfoIcon />
				<Alert.Title>
					{source === 'limited' ? 'Check the event dates' : 'Burning 4000 rewards'}
				</Alert.Title>
				<Alert.Description>
					{#if source === 'limited'}
						These rewards are event-dependent and may no longer be obtainable. They are not part of
						the permanent guidebook or quest totals.
					{:else}
						All 18 stages give four bags of each inventory type and two all-in-one bags: +24 slots
						per character inventory, +96 slots in total. Availability depends on your server’s
						Burning program.
					{/if}
				</Alert.Description>
			</Alert.Root>
		{/if}

		<Field.FieldGroup class="filter-fields">
			<Field.Field>
				<Field.FieldLabel for="inventory-search">Search this source</Field.FieldLabel>
				<Input
					id="inventory-search"
					type="search"
					placeholder="Quest, area, NPC, or bag type…"
					bind:value={query}
				/>
			</Field.Field>
			<Field.Field orientation="horizontal" class="hide-field">
				<Switch id="hide-completed" bind:checked={hideCompleted} />
				<Field.FieldLabel for="hide-completed">Hide completed</Field.FieldLabel>
			</Field.Field>
		</Field.FieldGroup>

		<div class="list-toolbar">
			<p aria-live="polite">
				{visibleEntries.length}
				{visibleEntries.length === 1 ? 'source' : 'sources'} shown
			</p>
			<div class="list-actions">
				<Button
					variant="outline"
					size="sm"
					disabled={!storageReady || !visibleEntries.some((entry) => !completedSet.has(entry.id))}
					onclick={() =>
						setCompleted(
							visibleEntries.map((entry) => entry.id),
							true
						)}
				>
					<CheckCheckIcon data-icon="inline-start" /> Complete shown
				</Button>
				<Button
					variant="ghost"
					size="sm"
					disabled={!storageReady || !visibleEntries.some((entry) => completedSet.has(entry.id))}
					onclick={() =>
						setCompleted(
							visibleEntries.map((entry) => entry.id),
							false
						)}
				>
					Clear shown
				</Button>
				<Button variant="ghost" size="sm" disabled={!previous} onclick={undo}>
					<Undo2Icon data-icon="inline-start" /> Undo
				</Button>
			</div>
		</div>
		<p class="sr-only" role="status">{announcement}</p>

		{#if visibleEntries.length === 0}
			<Empty.Root class="border">
				<Empty.Header>
					<Empty.Media variant="icon"><SearchIcon /></Empty.Media>
					<Empty.Title>
						{hideCompleted && checkedEntries.length === sourceEntries.length
							? 'All done in this section'
							: 'No matching rewards'}
					</Empty.Title>
					<Empty.Description>Try another search or show completed sources.</Empty.Description>
				</Empty.Header>
				<Empty.Content>
					<Button
						variant="outline"
						onclick={() => {
							query = '';
							hideCompleted = false;
						}}
					>
						Reset filters
					</Button>
				</Empty.Content>
			</Empty.Root>
		{:else}
			<div class="reward-groups" data-guide={source === 'guide'}>
				{#each groups as group (group.id)}
					<Card.Root class="reward-card">
						<Card.Header>
							<Card.Title><h3>{group.title}</h3></Card.Title>
							<Card.Description>
								{group.entries.length}
								{group.entries.length === 1 ? 'source' : 'sources'} shown
							</Card.Description>
						</Card.Header>
						<Card.Content>
							<Field.FieldSet>
								<Field.FieldLegend class="sr-only">{group.title}</Field.FieldLegend>
								<Field.FieldGroup class="reward-list">
									{#each group.entries as entry (entry.id)}
										<div class="reward-row" data-complete={completedSet.has(entry.id)}>
											<Field.Field orientation="horizontal">
												<Checkbox
													id={entry.id}
													disabled={!storageReady}
													checked={completedSet.has(entry.id)}
													onCheckedChange={(checked) => setCompleted([entry.id], checked)}
													aria-describedby={`${entry.id}-rewards`}
												/>
												<Field.FieldContent>
													<Field.FieldLabel for={entry.id}>{entry.title}</Field.FieldLabel>
													{#if entry.level || entry.location || entry.note}
														<Field.FieldDescription>
															{[entry.level, entry.location, entry.note]
																.filter(Boolean)
																.join(' · ')}
														</Field.FieldDescription>
													{/if}
													<div id={`${entry.id}-rewards`} class="reward-badges">
														{#each rewardList(entry) as reward (reward.type)}
															<Badge variant="outline">
																{bagLabels[reward.type]} ×{reward.count}
															</Badge>
														{/each}
													</div>
												</Field.FieldContent>
											</Field.Field>
										</div>
									{/each}
								</Field.FieldGroup>
							</Field.FieldSet>
						</Card.Content>
					</Card.Root>
				{/each}
			</div>
		{/if}
	</section>

	<section class="bag-guide" aria-labelledby="bag-guide-title">
		<div class="section-heading">
			<div>
				<p class="eyebrow">02 / Know your bags</p>
				<h2 id="bag-guide-title">How expansion works</h2>
			</div>
		</div>
		<div class="bag-rules">
			{#each [{ title: 'Individual bag', amount: '+4 slots', detail: 'Adds space to the named inventory. Maximum 240 slots per category.' }, { title: 'All-in-one bag', amount: '+4 to each', detail: 'Expands Equipment, Consumables, Etc., and Event together.' }, { title: 'Storage bag', amount: '+4 slots', detail: 'Expands regular storage, up to 480 slots. Shared across the server.' }, { title: 'Memorial storage', amount: '+4 slots', detail: 'Expands Memorial storage, up to 400 slots.' }] as rule (rule.title)}
				<div>
					<h3>{rule.title}</h3>
					<strong>{rule.amount}</strong>
					<p>{rule.detail}</p>
				</div>
			{/each}
		</div>
		<Alert.Root>
			<InfoIcon />
			<Alert.Title>Use all-in-one bags before a category is full</Alert.Title>
			<Alert.Description>
				If any of the four inventories is at its limit, you cannot use an all-in-one bag. Exchange
				it for individual bags with Toma on the GM Event Map. Storage and pet inventory expansions
				apply across the server, rather than to one character.
			</Alert.Description>
		</Alert.Root>
	</section>

	<footer class="source-note">
		<p>
			Translated from <a
				href="https://latale.wiki/inventory-expansion"
				target="_blank"
				rel="noreferrer"
			>
				RamuWiki’s inventory expansion guide
			</a> · Source reviewed July 27, 2026.
		</p>
		<p>
			This is a translation of the Korean guide. Quest names and reward availability may differ on
			the Global service. Search also accepts the original Korean names.
		</p>
	</footer>
</div>

<style>
	.checklist,
	.bag-guide {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.section-heading {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 24px;
	}
	h2 {
		margin: 0;
		font-size: 21px;
		font-weight: 690;
		line-height: 1.3;
	}
	.save-status {
		max-width: 280px;
		margin: 0;
		color: var(--muted-foreground);
		font-size: 13px;
		line-height: 1.6;
		text-align: right;
	}
	.progress-panel {
		overflow: hidden;
		padding: 22px;
		border: 1px solid var(--border);
		border-radius: 14px;
		background: var(--card);
	}
	.progress-heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
	}
	.progress-heading h3 {
		margin: 0 0 6px;
		font-size: 16px;
		font-weight: 650;
	}
	.progress-heading p {
		margin: 0;
		color: var(--muted-foreground);
		font-size: 13px;
		line-height: 1.6;
	}
	.progress-heading .progress-count {
		min-width: 140px;
		text-align: right;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.progress-count strong {
		color: var(--foreground);
		font-size: 28px;
		line-height: 1;
		font-weight: 650;
	}
	.progress-count span {
		display: block;
		font-size: 12px;
	}
	progress {
		display: block;
		width: 100%;
		height: 5px;
		margin: 16px 0 22px;
		border: none;
		border-radius: 4px;
		overflow: hidden;
		background: var(--subtle);
		color: var(--ice);
		accent-color: var(--ice);
	}
	progress::-webkit-progress-bar {
		background: var(--subtle);
	}
	progress::-webkit-progress-value {
		background: var(--ice);
	}
	progress::-moz-progress-bar {
		background: var(--ice);
	}
	.slot-totals {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 16px;
	}
	.slot-totals > div {
		padding-left: 16px;
		border-left: 1px solid var(--border);
	}
	.slot-totals > div:first-child {
		padding-left: 0;
		border-left: 0;
	}
	.slot-totals p {
		margin: 0 0 6px;
		font-size: 13px;
		color: var(--muted-foreground);
	}
	.slot-totals strong {
		font-size: 27px;
		font-weight: 600;
		letter-spacing: -0.04em;
		font-variant-numeric: tabular-nums;
	}
	.slot-totals strong span {
		font-size: 15px;
		color: var(--muted-foreground);
		font-weight: 400;
	}
	.totals-note {
		margin: 18px 0 0;
		font-size: 13px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	:global(.filter-fields) {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 24px;
		align-items: end;
	}
	:global(.hide-field) {
		width: auto;
		min-height: 36px;
		padding-bottom: 4px;
	}
	.list-toolbar,
	.list-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.list-toolbar {
		justify-content: space-between;
		margin-top: -8px;
	}
	.list-toolbar p {
		margin: 0;
		font-size: 13px;
		color: var(--muted-foreground);
	}
	.reward-groups {
		display: grid;
		grid-template-columns: 1fr;
		gap: 20px;
		align-items: start;
	}
	.reward-groups[data-guide='true'] {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	:global(.reward-card) {
		min-width: 0;
	}
	:global(.reward-list) {
		gap: 0;
	}
	.reward-row {
		padding: 15px 0;
		border-bottom: 1px solid var(--border);
	}
	.reward-row:first-child {
		padding-top: 0;
	}
	.reward-row:last-child {
		padding-bottom: 0;
		border-bottom: 0;
	}
	.reward-row[data-complete='true'] :global([data-slot='field-label']) {
		color: var(--muted-foreground);
		text-decoration: line-through;
	}
	.reward-badges {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
		margin-top: 4px;
	}
	.bag-guide {
		margin-top: 42px;
		padding-top: 28px;
		border-top: 1px solid var(--border);
	}
	.bag-rules {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 24px;
	}
	.bag-rules h3 {
		margin: 0 0 8px;
		font-size: 13px;
		font-weight: 550;
	}
	.bag-rules strong {
		font-family: var(--font-display);
		font-size: 24px;
		color: var(--ink);
		font-weight: 500;
	}
	.bag-rules p {
		margin: 8px 0 0;
		color: var(--muted-foreground);
		font-size: 13px;
		line-height: 1.7;
	}
	.source-note {
		margin-top: 28px;
		padding-top: 18px;
		border-top: 1px solid var(--border);
		color: var(--muted-foreground);
		font-size: 13px;
		line-height: 1.8;
	}
	.source-note p {
		margin: 0 0 4px;
	}
	.source-note a {
		color: var(--foreground);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	@media (max-width: 1050px) {
		.slot-totals {
			gap: 10px;
		}
		.slot-totals > div {
			padding-left: 10px;
		}
		.slot-totals strong {
			font-size: 24px;
		}
	}
	@media (max-width: 700px) {
		.section-heading {
			align-items: start;
			flex-direction: column;
			gap: 10px;
		}
		.save-status {
			text-align: left;
			max-width: none;
		}
		.progress-panel {
			padding: 18px;
		}
		.progress-heading {
			align-items: start;
			gap: 12px;
		}
		.progress-heading .progress-count {
			min-width: 105px;
			white-space: normal;
		}
		.slot-totals {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px 10px;
		}
		.slot-totals > div:nth-child(odd) {
			border-left: 0;
			padding-left: 0;
		}
		:global(.filter-fields) {
			grid-template-columns: 1fr;
			gap: 14px;
		}
		.reward-groups[data-guide='true'] {
			grid-template-columns: 1fr;
		}
		.bag-rules {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.list-toolbar {
			gap: 14px;
		}
	}

	.slot-totals strong {
		color: var(--ice);
	}
	.slot-totals > div {
		border-color: var(--control);
	}
	.progress-heading h3 {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 21px;
	}
	.progress-heading h3 img {
		filter: drop-shadow(0 3px 4px #110f3440);
	}
	.progress-count strong {
		font-size: 34px;
		color: var(--lit);
	}
	.progress-panel {
		border-radius: 17px;
	}
	.progress-panel progress {
		height: 7px;
	}
	.reward-row {
		border-radius: 5px;
		transition: background 0.16s;
	}
	.reward-row:hover {
		background: var(--hover);
	}
	.reward-row[data-complete='true'] {
		background: color-mix(in srgb, var(--ice) 4%, transparent);
	}
	@media (max-width: 700px) {
		.checklist {
			gap: 14px;
		}
		.section-heading {
			gap: 6px;
		}
		.progress-heading h3 {
			font-size: 18px;
		}
		.slot-totals strong {
			font-size: 19px;
		}
		.progress-heading {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 106px;
		}
		.progress-heading > div {
			display: contents;
		}
		.progress-heading p:not(.progress-count) {
			grid-row: 2;
			grid-column: 1/-1;
		}
		.progress-heading h3 {
			align-self: center;
			line-height: 1.15;
			gap: 6px;
		}
		.progress-heading h3 img {
			width: 32px;
			height: 32px;
		}
	}
</style>
