<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Gift from '@lucide/svelte/icons/gift';
	import Leaf from '@lucide/svelte/icons/leaf';
	import { scenarioText } from '#lib/scenario-guide.js';
	import type { ScenarioItem, ScenarioStep } from '#lib/types.ts';
	import type { ReaderLanguage } from './scenario-nav';

	let {
		step,
		originalStep,
		language,
		rewards = false
	}: {
		step: ScenarioStep;
		originalStep: ScenarioStep;
		language: ReaderLanguage;
		rewards?: boolean;
	} = $props();

	const lang = $derived(language === 'ko' ? 'ko' : 'en');
	const dual = $derived(language === 'both');
	function sameItem(a: ScenarioItem, b: ScenarioItem) {
		return a.id === b.id && a.count === b.count && a.name === b.name && a.description === b.description;
	}
	// The Korean guide also contains free-text references without a game item ID.
	const originals = $derived(lang === 'ko' ? originalStep.targets.items : originalStep.targets.items.filter((item) => item.id));
	const required = $derived(
		step.targets.items.map((item, index) => {
			const consumed = step.consumedItems.findIndex((entry) => sameItem(entry, item));
			return {
				...step.consumedItems[consumed],
				...item,
				consumed: consumed >= 0,
				original: { ...originalStep.consumedItems[consumed], ...originals[index] }
			};
		})
	);
	const consumed = $derived(
		step.consumedItems
			.map((item, index) => ({ ...item, original: originalStep.consumedItems[index], consumed: true }))
			.filter((item) => !required.some((entry) => sameItem(entry, item)))
	);
</script>

{#snippet detail(item: ScenarioItem, textLanguage: string)}
	{#if item.npc || item.place}
		<p>Given by <span lang={textLanguage}>{[item.npc, item.place].filter(Boolean).join(' · ')}</span></p>
	{/if}
	{#if item.obtainedFrom}
		<p>
			Obtained in <span lang={textLanguage}
				>{[item.obtainedFrom.stepName, item.obtainedFrom.npc, item.obtainedFrom.place]
					.filter(Boolean)
					.join(' · ')}</span
			>
		</p>
		{#if item.obtainedFrom.method}<p lang={textLanguage}>{scenarioText(item.obtainedFrom.method)}</p>{/if}
	{/if}
{/snippet}

{#snippet list(entries: (ScenarioItem & { original: ScenarioItem; consumed?: boolean })[], title: string)}
	<ul aria-label={title}>
		{#each entries as item, i (item.id + '-' + i)}
			<li>
				{#snippet name()}
					{#if rewards}<Gift size={17} />{:else}<Leaf size={17} />{/if}
					<b
						><span {lang}>{scenarioText(item.name)}</span>
						{#if dual}<span lang="ko" class="korean">{scenarioText(item.original.name)}</span>{/if}
					</b>
					{#if item.count > 0}<strong>×{item.count.toLocaleString('en-US')}</strong>{/if}
				{/snippet}
				{#if item.description}
					<details>
						<summary>{@render name()}<ChevronDown size={14} /><span class="sr-only">Item description</span></summary>
						<p class="description" {lang}>{scenarioText(item.description).trim()}</p>
						{#if dual}<p class="description" lang="ko">{scenarioText(item.original.description).trim()}</p>{/if}
					</details>
				{:else}
					<div class="name">{@render name()}</div>
				{/if}
				{#if item.consumed}<p>Consumed when you turn in the quest.</p>{/if}
				{@render detail(item, lang)}
				{#if dual}{@render detail(item.original, 'ko')}{/if}
			</li>
		{/each}
	</ul>
{/snippet}

{#if rewards}
	{#if step.rewardItems.length}
		<details class="rewards">
			<summary
				><Gift size={17} /> Quest rewards <span class="count">{step.rewardItems.length}</span><ChevronDown
					size={17}
				/></summary
			>
			{@render list(
				step.rewardItems.map((item, i) => ({ ...item, original: originalStep.rewardItems[i] })),
				'Quest rewards'
			)}
		</details>
	{/if}
{:else}
	{#if required.length || consumed.length}
		{@render list([...required, ...consumed], 'Quest items')}
	{/if}
	{#if step.grantedItems.length}
		<h3>Given during this step</h3>
		{@render list(
			step.grantedItems.map((item, i) => ({ ...item, original: originalStep.grantedItems[i] })),
			'Given during this step'
		)}
	{/if}
{/if}

<style>
	ul { display:grid; gap:8px; margin:15px 0; }
	li { border-radius:11px; background:color-mix(in srgb,var(--subtle) 88%,var(--lit) 5%); padding:13px 16px; }
	h3 { margin-top:18px; font-size:16px; font-weight:650; }
	.name,summary { display:flex; gap:10px; align-items:center; list-style:none; font-size:16px; line-height:1.4; font-weight:620; }
	li :global(svg),.rewards :global(svg) { color:var(--lit); flex-shrink:0; }
	b { font-weight:620; flex:1; }
	strong { color:var(--warm); }
	.korean { color:var(--soft); font-size:.9em; font-weight:500; margin-inline-start:6px; }
	p { font-size:14px; line-height:1.55; color:var(--soft); margin:3px 0 0 27px; white-space:pre-line; }
	.description { margin-block:10px; color:var(--ink); }
	summary { cursor:pointer; }
	summary:hover { color:var(--lit); }
	summary::-webkit-details-marker { display:none; }
	summary :global(svg:last-of-type) { margin-left:auto; transition:transform .15s; }
	details[open] > summary :global(svg:last-of-type) { transform:rotate(180deg); }
	.rewards { border-top:1px solid var(--line); margin-top:10px; padding-top:17px; }
	.count { padding:2px 8px; border-radius:6px; color:var(--lit); background:var(--subtle); font-size:14px; }
	@media(max-width:760px) {
		li { padding:10px; }
		ul { margin:10px 0; }
		.name,summary { font-size:14px; gap:6px; }
		p { font-size:12.5px; margin-left:23px; }
		.rewards { padding-top:11px; }
		.count { font-size:12px; padding-block:4px; }
	}
</style>
