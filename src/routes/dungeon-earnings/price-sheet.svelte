<script lang="ts">
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import * as InputGroup from '#lib/components/ui/input-group/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import type { DungeonEarningsSnapshotPrice as Price } from '#lib/types.ts';
	import { formatCompactEly, normalizeElyInput, parseElyInput } from '#lib/ely.js';
	import { amount, formatDate } from './display';

	let {
		open = $bindable(),
		overrides = $bindable(),
		drafts = $bindable(),
		missing,
		prices,
		priceLabel,
		selected,
		invalid
	}: {
		open: boolean;
		overrides: Record<string, string>;
		drafts: Record<string, string>;
		missing: string[];
		prices: Price[];
		priceLabel: (price: Price) => string;
		selected: Set<string>;
		invalid: string[];
	} = $props();

	const kinds = {
		market: 'Market sale',
		service: 'Service price',
		cost: 'Seller cost',
		buff: 'Buff activation'
	};
	let confirmReset = $state(false);
	let grouped = $derived([
		{
			title: 'This dungeon',
			entries: prices.filter((price) => selected.has(price.itemId) && price.kind !== 'buff')
		},
		{
			title: 'Active buffs',
			entries: prices.filter((price) => selected.has(price.itemId) && price.kind === 'buff')
		},
		{ title: 'Other dungeons and buffs', entries: prices.filter((price) => !selected.has(price.itemId)) }
	]);

	function commit(id: string) {
		const draft = drafts[id];
		if (draft === undefined) return;
		if (!draft.trim()) delete overrides[id];
		else if (parseElyInput(draft) !== null) overrides[id] = normalizeElyInput(draft);
		else return;
		delete drafts[id];
	}

	function changeOpen(next: boolean) {
		confirmReset = false;
		if (!next) Object.keys(drafts).forEach(commit);
		open = next;
	}

	function focusProblem(event?: Event) {
		const id = invalid[0] ?? missing[0];
		if (!id) return;
		const field = document.getElementById('price-' + id);
		if (!field) return;
		event?.preventDefault();
		field.focus();
		field.scrollIntoView({ block: 'center' });
	}
</script>

<Sheet.Root bind:open={() => open, changeOpen}>
	<Sheet.Content
		class="data-[side=right]:w-full data-[side=right]:sm:max-w-lg gap-0"
		onOpenAutoFocus={focusProblem}
	>
		<Sheet.Header class="px-5 py-5 pr-12 gap-2">
			<Sheet.Title>Price assumptions</Sheet.Title>
			<Sheet.Description>
				Enter the full listing before fees, like 300m or 10b. Clear a field to restore its default.
			</Sheet.Description>
		</Sheet.Header>
		<div class="prices">
			{#each grouped as group (group.title)}
				{#if group.entries.length}
					<h3>{group.title}</h3>
					<Field.Group class="gap-0">
						{#each group.entries as price (price.itemId)}
							{const id = $derived(price.itemId)}
							{const custom = $derived(Object.hasOwn(overrides, id))}
							{const hasError = $derived(invalid.includes(id))}
							<Field.Field class="gap-1 py-4" data-invalid={hasError}>
								<div class="row">
									<div>
										<Field.Label for={'price-' + id}>{priceLabel(price)}</Field.Label>
										<small
											>{kinds[price.kind]}{custom
												? ' · Custom'
												: price.provisional
													? ' · Preliminary'
													: ''}</small
										>
									</div>
									<InputGroup.Root class="h-10">
										<InputGroup.Input
											id={'price-' + id}
											type="text"
											inputmode="text"
											autocomplete="off"
											spellcheck={false}
											placeholder={price.status === 'priced' ? amount(price.unitEly) : 'Pending'}
											value={drafts[id] ?? overrides[id] ?? ''}
											oninput={(event) => {
												confirmReset = false;
												drafts[id] = event.currentTarget.value;
											}}
											onblur={() => commit(id)}
											aria-invalid={hasError}
											aria-describedby={'price-note-' + id}
										/>
										<InputGroup.Addon align="inline-end">Ely</InputGroup.Addon>
									</InputGroup.Root>
								</div>
								<div id={'price-note-' + id}>
									{#if hasError}
										<Field.Error>Unsaved. Enter a whole Ely amount like 200m or 9b.</Field.Error>
										<button
											class="discard"
											onclick={() => {
												delete drafts[id];
												document.getElementById('price-' + id)?.focus();
											}}>Discard edit</button
										>
									{:else if custom}
										<small
											>{price.status === 'priced'
												? 'Default · ' + formatCompactEly(price.unitEly)
												: 'No default quote'}</small
										>
									{/if}
									<details>
										<summary
											>{price.asOf ? formatDate(price.asOf) : custom ? 'Your quote' : 'Quote required'} · Details</summary
										>
										<p>{price.note}</p>
									</details>
								</div>
							</Field.Field>
						{/each}
					</Field.Group>
				{/if}
			{/each}
			<p class="end">Fixed and zero-cost buffs use the maintained values.</p>
		</div>
		<Sheet.Footer class="flex-row flex-wrap items-center justify-between p-5">
			{#if confirmReset}
				<span>Clear all custom prices?</span>
				<Button
					variant="outline"
					onclick={() => {
						confirmReset = false;
					}}>Cancel</Button
				>
				<Button
					onclick={() => {
						drafts = {};
						overrides = {};
						confirmReset = false;
					}}>Reset</Button
				>
			{:else}
				<Button
					variant="outline"
					disabled={!Object.keys(overrides).length && !Object.keys(drafts).length}
					onclick={() => {
						confirmReset = true;
					}}>Reset price overrides</Button
				>
				{#if invalid.length}
					<Button onclick={() => focusProblem()}>Review errors</Button>
				{:else}
					<Button onclick={() => changeOpen(false)}>Done</Button>
				{/if}
			{/if}
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>

<style>
	.prices {
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		border-block: 1px solid var(--line);
		padding-inline: 20px;
	}
	h3 {
		background: var(--tint);
		color: var(--lit);
		font-size: 0.9375rem;
		font-weight: 620;
		padding: 12px 20px;
		margin-inline: -20px;
	}
	.prices :global([data-slot='field'] + [data-slot='field']) {
		border-top: 1px solid var(--line);
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(112px, 34%);
		align-items: center;
		gap: 12px;
	}
	.row :global(label) {
		line-height: 1.35;
	}
	small,
	p,
	details {
		display: block;
		color: var(--soft);
		font-size: 0.8125rem;
		line-height: 1.5;
	}
	small {
		margin-top: 3px;
	}
	.discard {
		font-weight: 600;
		color: var(--lit);
		padding-block: 4px;
		text-decoration: underline;
	}
	summary {
		font-weight: 560;
		color: var(--lit);
		width: fit-content;
		padding-block: 3px;
	}
	.end {
		margin-bottom: 20px;
	}
	@media (max-width: 365px) {
		.row {
			grid-template-columns: 1fr;
		}
	}
</style>
