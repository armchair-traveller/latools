<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Search from '@lucide/svelte/icons/search';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { titleFor, type ScenarioFilter, type ScenarioResult, type ReaderLanguage } from './scenario-nav';

	let {
		script,
		language,
		chapters,
		chapterNames,
		current,
		total,
		search,
		select,
		filters
	}: {
		script: boolean;
		language: ReaderLanguage;
		chapters: number[];
		chapterNames: Record<string, string>;
		current: number;
		filters?: ScenarioFilter;
		total: number;
		search: (filters: ScenarioFilter) => ScenarioResult[];
		select: (id: number, stepId?: number, filters?: ScenarioFilter) => void;
	} = $props();

	let open = $state(false);
	let query = $state('');
	let type = $state<ScenarioFilter['type']>('all');
	let chapter = $state('all');
	let results = $derived(open ? search({ query, type, chapter }) : []);
	let placeholder = $derived(script ? 'Search story titles…' : 'Search quests, NPCs or items…');

	afterNavigate(({ shallow }) => {
		if (shallow) return;
		const q = page.url.searchParams.get('q');
		if (q) {
			query = q;
			type = 'all';
			chapter = 'all';
			open = true;
		}
	});

	function setOpen(next: boolean) {
		if (next) {
			query = filters?.query ?? '';
			chapter = filters?.chapter ?? 'all';
			type = filters?.type ?? 'all';
		}
		open = next;
	}

	function openUniqueResult(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing || results.length !== 1) return;
		const result = results[0];
		choose(result.id, result.matches?.length === 1 ? result.matches[0].id : undefined);
	}

	function choose(id: number, stepId?: number) {
		open = false;
		select(id, stepId, query.trim() || type !== 'all' || chapter !== 'all' ? { query, type, chapter } : undefined);
	}
</script>

<Sheet.Root {open} onOpenChange={setOpen}>
	<Sheet.Trigger>
		{#snippet child({ props })}
			<button {...props} class="search" aria-label={placeholder.slice(0, -1)}>
				<Search size={18} /><span>{placeholder}</span>
			</button>
		{/snippet}
	</Sheet.Trigger>
	<Sheet.Content class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
		<Sheet.Header class="gap-1 px-6 pt-6">
			<Sheet.Title class="font-serif text-3xl leading-tight">Find a {script ? 'story' : 'quest'}</Sheet.Title>
			<Sheet.Description>Search in English or Korean.</Sheet.Description>
		</Sheet.Header>
		<div class="filters">
			<Input
				type="search"
				onkeydown={openUniqueResult}
				aria-label={placeholder.slice(0, -1)}
				bind:value={query}
				{placeholder}
				class="col-span-2 h-11 text-base"
			/>
			<select bind:value={type} aria-label="Filter by type">
				<option value="all">All scenarios</option>
				<option value="main">Main</option>
				<option value="sub">Side</option>
			</select>
			<select bind:value={chapter} aria-label="Filter by chapter">
				<option value="all">All chapters</option>
				{#each chapters as n (n)}<option value={String(n)}
						>Chapter {n}{chapterNames[n] ? ' · ' + chapterNames[n] : ''}</option
					>{/each}
			</select>
			<div class="count">
				<span role="status">{results.length} of {total} scenarios</span>
				{#if query || type !== 'all' || chapter !== 'all'}
					<button
						onclick={() => {
							query = '';
							type = 'all';
							chapter = 'all';
						}}>Clear filters</button
					>
				{/if}
			</div>
		</div>
		<ul class="results">
			{#each results as entry (entry.id)}
				<li>
					<button
						class="result"
						aria-current={entry.id === current ? 'page' : undefined}
						onclick={() => choose(entry.id)}
					>
						<span class="title" lang={language === 'ko' ? 'ko' : 'en'}>{titleFor(entry, language)}</span>
						<span
							>Chapter {entry.chapter} · {entry.type === 'main' ? 'Main' : 'Side'} · {entry.levelLabel} · {entry.stepCount}
							{entry.stepCount === 1 ? 'step' : 'steps'}</span
						>
					</button>
					{#each entry.matches || [] as step (step.id)}
						<button class="match" onclick={() => choose(entry.id, step.id)}
							><ChevronRight size={14} />{step.name}</button
						>
					{/each}
				</li>
			{:else}
				<li class="empty">No scenarios found. Try a different spelling or clear the filters.</li>
			{/each}
		</ul>
	</Sheet.Content>
</Sheet.Root>

<style>
	.search, select { display:flex; align-items:center; gap:14px; color:var(--soft); background:var(--ui); border:1px solid var(--panel-stroke); border-radius:9px; height:37px; padding-inline:13px; font-weight:500; font-size:14px; cursor:pointer; }
	.search { width:clamp(230px,21vw,275px); white-space:nowrap; }
	.search:hover, select:hover { border-color:var(--lit); color:var(--ink); }
	.filters { display:grid; gap:10px; padding:0 24px; grid-template-columns:repeat(2,minmax(0,1fr)); }
	select { background-color:var(--field); min-width:0; color:var(--ink); height:41px; }
	.count { grid-column:1/-1; display:flex; align-items:center; justify-content:space-between; color:var(--soft); font-weight:600; font-size:13px; padding-block:8px 16px; }
	.count button { color:var(--lit); cursor:pointer; }
	.results { overflow:auto; overscroll-behavior:contain; padding:0 16px 24px; border-top:1px solid var(--line); }
	.results li { padding-block:6px; border-bottom:1px solid var(--line); }
	.result, .match { display:flex; width:100%; padding:10px; color:var(--soft); text-align:left; cursor:pointer; font-size:13px; gap:4px; border-radius:9px; overflow-wrap:anywhere; }
	.result { flex-direction:column; }
	.title { color:var(--ink); font-size:16px; font-weight:650; }
	.result[aria-current] { background:var(--tint); }
	.match { padding:7px 10px 7px 20px; color:var(--lit); align-items:center; font-size:14px; }
	.result:hover,.match:hover { background:var(--hover); }
	.results li.empty { padding:24px 8px; text-align:center; color:var(--soft); font-size:15px; line-height:1.6; }
	@media(max-width:1060px) {
		.search { padding:0; width:34px; justify-content:center; border:0; background:transparent; color:var(--ink); }
		.search span { display:none; }
	}
</style>
