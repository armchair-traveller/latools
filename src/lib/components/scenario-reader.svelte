<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { navigating } from '$app/state';
	import { asset, resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import List from '@lucide/svelte/icons/list';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import LockKeyholeOpen from '@lucide/svelte/icons/lock-keyhole-open';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ToolTitle from './tool-title.svelte';
	import ScenarioSearch from './scenario-search.svelte';
	import ScenarioCopy from './scenario-copy.svelte';
	import {
		guideLink,
		scriptLink,
		titleFor,
		type ReaderLanguage,
		type ReaderStep,
		type ScenarioEntry,
		type ScenarioFilter,
		type ScenarioResult
	} from './scenario-nav';

	let {
		entries,
		scenarioId,
		steps,
		index,
		language,
		children,
		search,
		script = false,
		requirements = [],
		originalStep,
		extra,
		source,
		credit,
		chapterNames = {}
	}: {
		entries: ScenarioEntry[];
		scenarioId: number;
		steps: ReaderStep[];
		index: number;
		language: ReaderLanguage;
		children: Snippet;
		search: (filters: ScenarioFilter) => ScenarioResult[];
		script?: boolean;
		requirements?: { text: string; lang: 'en' | 'ko'; title?: string; id?: number; suffix?: string }[];
		originalStep?: string;
		extra?: string;
		chapterNames?: Record<string, string>;
		source: string;
		credit: string;
	} = $props();

	const current = $derived(entries.find((entry) => entry.id === scenarioId) || entries[0]);
	const lang = $derived(language === 'ko' ? 'ko' : 'en');
	const options = $derived(entries.filter((entry) => entry.type === current.type && entry.chapter === current.chapter));
	const chapters = $derived([...new Set(entries.map((entry) => entry.chapter))].sort((a, b) => a - b));
	let activeFilters = $state<ScenarioFilter>();
	const matches = $derived(activeFilters ? search(activeFilters) : []);
	const filtered = $derived(matches.some((entry) => entry.id === scenarioId));
	const series = $derived(
		filtered ? matches : entries.filter((entry) => entry.type === current.type).sort((a, b) => a.chapter - b.chapter)
	);
	const position = $derived(series.findIndex((entry) => entry.id === scenarioId));
	const next = $derived(series[position + 1]);
	const previous = $derived(series[position - 1]);
	const step = $derived(steps[index]);
	const busy = $derived(navigating.to?.route.id === (script ? '/scenario-script' : '/scenario'));
	const link = $derived(script ? scriptLink : guideLink);
	const counterpart = $derived(script ? guideLink : scriptLink);
	const art = $derived(
		current.chapter === 1 ? '/art/Door_of_Dreams.jpg' : current.chapter === 2 ? '/art/moon17.jpg' : '/art/moon18.jpg'
	);
	let expandedId = $state<number>();
	let reader: HTMLElement;

	async function select(id: number, stepId?: number, text: ReaderLanguage = language) {
		await goto(resolve(link(text, id, stepId)), { noScroll: true, keepFocus: true });
		await tick();
		if (reader?.getBoundingClientRect().top < 0) {
			reader.scrollIntoView({ block: 'start', behavior: 'instant' });
			reader.focus({ preventScroll: true });
		}
	}

	function choose(id: number, stepId?: number, filters?: ScenarioFilter) {
		activeFilters = filters;
		void select(id, stepId);
	}

	function changeGroup(type: string, chapter: number) {
		const first = entries.find((entry) => entry.type === type && entry.chapter === chapter);
		if (first) choose(first.id);
	}

	// Keep the current step visible in a long chapter without moving the page.
	function revealStep(timeline: HTMLOListElement) {
		const active = timeline.children[index] as HTMLElement | undefined;
		if (!active || expandedId === scenarioId) return;
		const top = active.offsetTop;
		if (top < timeline.scrollTop || top + active.offsetHeight > timeline.scrollTop + timeline.clientHeight) {
			timeline.scrollTop = Math.max(0, top - (timeline.clientHeight - active.offsetHeight) / 2);
		}
	}
</script>

{#snippet prerequisiteList()}
	{#each requirements as item, n (n)}
		<p lang={item.lang}>
			{item.text}{#if item.id}<a href={resolve(guideLink(language, item.id))}>{item.title}</a>{item.suffix}{/if}
		</p>
	{:else}
		<p>{current.levelLabel}{extra ? ' · ' + extra : ''}</p>
	{/each}
{/snippet}

<ToolTitle>
	<div class="controls">
		<ScenarioSearch
			{script}
			{language}
			{chapters}
			{chapterNames}
			current={scenarioId}
			total={entries.length}
			{search}
			select={choose}
			filters={filtered ? activeFilters : undefined}
		/>
		<label class="picker language">
			<span>{language === 'both' ? 'EN + KO' : language === 'ko' ? 'Korean' : 'English'}</span>
			<ChevronDown size={15} />
			<select
				aria-label="Text language"
				value={language}
				disabled={busy}
				onchange={(ev) => select(scenarioId, step?.id, ev.currentTarget.value as ReaderLanguage)}
			>
				<option value="en">English</option>
				<option value="ko">Korean</option>
				{#if !script}<option value="both">EN + KO</option>{/if}
			</select>
		</label>
	</div>
</ToolTitle>

<div class="guide">
	<nav class={['toc panel', { pinned: expandedId !== scenarioId }]} aria-label="Scenario navigation">
		<div class="groups">
			<label class="picker">
				<span>{current.type === 'main' ? 'Main' : 'Side'}</span><ChevronDown size={16} />
				<select
					aria-label="Scenario type"
					value={current.type}
					disabled={busy}
					onchange={(ev) => changeGroup(ev.currentTarget.value, current.chapter)}
				>
					<option value="main">Main</option>
					<option value="sub">Side</option>
				</select>
			</label>
			<label class="picker">
				<span>Chapter {current.chapter}</span><ChevronDown size={16} />
				<select
					aria-label="Chapter"
					value={current.chapter}
					disabled={busy}
					onchange={(ev) => changeGroup(current.type, Number(ev.currentTarget.value))}
				>
					{#each chapters as number (number)}<option value={number}
							>Chapter {number}{chapterNames[number] ? ' · ' + chapterNames[number] : ''}</option
						>{/each}
				</select>
			</label>
		</div>
		<label class="picker quest">
			<span {lang}>{titleFor(current, language)}</span><ChevronDown size={16} />
			<select
				aria-label="Scenario"
				value={scenarioId}
				disabled={busy}
				onchange={(ev) => choose(Number(ev.currentTarget.value))}
			>
				{#each options as entry (entry.id)}
					<option value={entry.id}>{titleFor(entry, language)} · {entry.levelLabel}</option>
				{/each}
			</select>
		</label>
		{#if filtered}
			<div class="filtered">
				<span>Result {position + 1} of {series.length}</span>
				<button onclick={() => (activeFilters = undefined)}>Clear filters</button>
			</div>
		{/if}
		<div class="mobile-requirements">
			{#if requirements.length > 1}
				{#key scenarioId}
					<details>
						<summary
							><LockKeyholeOpen size={14} /><span>{current.levelLabel} ·</span> Prerequisites <ChevronDown
								size={15}
							/></summary
						>
						<div>{@render prerequisiteList()}</div>
					</details>
				{/key}
			{:else}
				<div class="requirements"><LockKeyholeOpen size={14} />{@render prerequisiteList()}</div>
			{/if}
		</div>
		<div class="desktop">
			<div class="requirements">
				<LockKeyholeOpen size={15} />
				<div>{@render prerequisiteList()}</div>
			</div>
			{#if steps.length}
				<div class="toc-title">{script ? 'Story' : 'Quest'} steps <span>{steps.length}</span></div>
				<ol {@attach revealStep} class={['timeline', { dense: steps.length > 7, expanded: expandedId === scenarioId }]}>
					{#each steps as item, n (item.id)}
						<li>
							<button
								class="step"
								disabled={busy}
								aria-current={n === index ? 'step' : undefined}
								onclick={() => select(scenarioId, item.id)}
							>
								<span>{n + 1}</span><span {lang}>{item.name}</span>
							</button>
						</li>
					{/each}
				</ol>
			{/if}
			{#if steps.length > 9}
				<button
					class="footnote"
					aria-expanded={expandedId === scenarioId}
					onclick={() => (expandedId = expandedId === scenarioId ? undefined : scenarioId)}
				>
					<List size={16} />{expandedId === scenarioId ? 'Show fewer steps' : 'All ' + steps.length + ' steps'}
					<ChevronDown class="ml-auto" size={16} />
				</button>
			{:else if next}
				<button class="footnote" disabled={busy} onclick={() => select(next.id)}>
					<span>Next scenario</span><b {lang}>{titleFor(next, language)}</b><ChevronRight size={15} />
				</button>
			{/if}
		</div>
	</nav>
	<article class="panel reader" aria-labelledby="step-title" aria-busy={busy} tabindex="-1" bind:this={reader}>
		<header
			class={[
				'hero',
				{
					first: current.chapter === 1,
					dual: originalStep,
					long: (step?.name.length || 0) > 25,
					medium: (step?.name.length || 0) > 16
				}
			]}
			style:--art={'url(' + asset(art) + ')'}
		>
			{#if step}
				<label class="picker which-step">
					<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"
						><path fill="currentColor" d="M8 0Q9.2 6.8 16 8Q9.2 9.2 8 16Q6.8 9.2 0 8Q6.8 6.8 8 0" /></svg
					>
					Step {index + 1} of {steps.length}
					<ChevronDown size={16} />
					<select
						aria-label="Jump to a step"
						value={step.id}
						disabled={busy}
						onchange={(ev) => select(scenarioId, Number(ev.currentTarget.value))}
					>
						{#each steps as item, n (item.id)}<option value={item.id}>{n + 1}. {item.name}</option>{/each}
					</select>
				</label>
			{/if}
			<h2 id="step-title" {lang}>{step?.name || titleFor(current, language)}</h2>
			{#if originalStep}<p lang="ko">{originalStep}</p>{/if}
		</header>
		<div class="reading">
			{#key step?.id}
				<div class="step-content">{@render children()}</div>
			{/key}
			<nav aria-label="Step navigation" class="actions">
				<button
					class="previous"
					aria-label={!index && previous ? 'Previous scenario' : 'Previous step'}
					disabled={busy || (!index && !previous)}
					onclick={() => (index ? select(scenarioId, steps[index - 1].id) : select(previous.id))}
				>
					{#if !index && previous}<ChevronLeft size={15} /><span class="desktop">Previous scenario</span><span class="mobile">Previous</span>{:else}Previous step{/if}
				</button>
				<a href={resolve(counterpart(language, scenarioId, step?.id))}>
					{#if script}<BookOpen size={17} />Guide{:else}<ScrollText size={17} /><span class="desktop"
							>Read dialogue</span
						><span class="mobile">Dialogue</span>{/if}
				</a>
				<button
					class="next"
					aria-label={!steps[index + 1] && next ? 'Next scenario' : 'Next step'}
					disabled={busy || (!steps[index + 1] && !next)}
					onclick={() => (steps[index + 1] ? select(scenarioId, steps[index + 1].id) : select(next.id))}
				>
					{#if !steps[index + 1] && next}<span class="desktop">Next scenario</span><span class="mobile">Next</span><ChevronRight size={15} />{:else}Next step{/if}
				</button>
			</nav>
		</div>
	</article>
	<p class="sr-only" role="status">
		{busy
			? 'Loading scenario'
			: step
				? step.name + ', step ' + (index + 1) + ' of ' + steps.length
				: script
					? 'English translation in progress'
					: 'No walkthrough steps available'}
	</p>
	<footer>
		<div class="scenario-actions" class:single={steps.length <= 1}>
			{#if steps.length > 1}
				<button disabled={!previous || busy} onclick={() => select(previous.id)}>
					<ChevronLeft size={15} />Previous scenario
				</button>
			{/if}
			<ScenarioCopy href={resolve(link(language, scenarioId))} label="Copy scenario link" />
			{#if steps.length > 1}
				<button disabled={!next || busy} onclick={() => select(next.id)}>
					Next scenario<ChevronRight size={15} />
				</button>
			{/if}
		</div>
		<p>{credit} <a href={source} target="_blank" rel="noreferrer">View original on RamuWiki</a></p>
	</footer>
</div>

<style>
	.guide {
		display: grid;
		grid-template-columns: clamp(295px,22.5vw,342px) minmax(0,1fr);
		gap: 22px;
		align-items: start;
		color: var(--ink);
		overflow-wrap: anywhere;
		font-weight: 470;
	}
	.panel {
		background: linear-gradient(135deg,var(--ui),color-mix(in srgb,var(--ui) 90%,var(--bg)));
		border: 1px solid var(--panel-stroke);
		border-radius: 17px;
		min-width: 0;
	}
	button,select { cursor:pointer; }
	button:disabled,select:disabled { opacity:.48; cursor:default; }
	button:focus-visible,a:focus-visible,.picker:focus-within { outline:2px solid var(--lit); outline-offset:2px; }
	.controls, .picker, .requirements, .footnote, .step, .actions, .scenario-actions, .actions a, .actions button, footer button {
		display:flex;
		align-items:center;
	}
	.guide :global(svg),.controls :global(svg) { flex-shrink:0; }
	.controls { gap:10px; }
	.picker {
		position:relative;
		justify-content:space-between;
		gap:8px;
		min-height:42px;
		border:1px solid var(--panel-stroke);
		padding:4px 12px;
		color:var(--ink);
		background:var(--field);
		border-radius:9px;
		font-size:15px;
		font-weight:550;
		line-height:1.25;
		transition:border-color .16s;
	}
	.picker:hover { border-color:var(--lit); }
	select { position:absolute; inset:0; width:100%; height:100%; opacity:0; font:500 16px var(--font-sans); letter-spacing:normal; text-transform:none; }
	.language { background:var(--ui); min-height:37px; min-width:109px; font-size:14px; }
	.toc { padding:21px 18px 0; }
	.groups { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
	.quest { margin:14px 0 4px; padding:5px 2px; min-height:37px; border:0; font-size:19px; font-weight:690; background:transparent; letter-spacing:-.025em; }
	.quest:hover { color:var(--lit); }
	.requirements { color:var(--soft); gap:6px; font-size:13px; padding-bottom:19px; line-height:1.6; }
	.filtered { display:flex; align-items:center; justify-content:space-between; color:var(--soft); font-size:13px; margin-block:7px; }
	.filtered button { color:var(--lit); font-weight:590; padding-block:4px; }
	.filtered button:hover { text-decoration:underline; }
	.toc a { color:var(--lit); text-decoration:underline; text-decoration-color:color-mix(in srgb,var(--lit) 60%,transparent); text-underline-offset:3px; }
	.toc a:hover { color:var(--ink); }
	.toc-title, .footnote, .actions { border-top:1px solid var(--panel-stroke); }
	.toc-title { display:flex; justify-content:space-between; font-size:14px; font-weight:620; color:var(--soft); padding:18px 3px 0; }
	.timeline {
		position:relative;
		margin-block:10px 20px;
		scrollbar-width:thin;
		scrollbar-color:var(--control) transparent;
		overflow-y:auto;
	}
	.timeline.dense { max-height:423px; margin-block:8px 12px; }
	.timeline.expanded { max-height:none; }
	.timeline li { isolation:isolate; position:relative; }
	.timeline li:not(:last-child):before { content:''; width:1px; height:100%; position:absolute; top:50%; left:22px; background:var(--control); z-index:-1; }
	.step {
		width:100%;
		min-height:52px;
		padding:6px 10px;
		gap:12px;
		text-align:left;
		font-size:15px;
		line-height:1.3;
		color:color-mix(in srgb,var(--soft) 70%,var(--ink));
		border-radius:11px;
		transition:background-color .15s;
	}
	.dense .step { min-height:47px; font-size:14px; }
	.step:hover { background:var(--hover); color:var(--ink); }
	.step:focus-visible { outline-offset:-2px; }
	.step span:first-child { flex-shrink:0; width:25px; text-align:center; border-radius:50%; border:1px solid var(--control); background:var(--subtle); line-height:23px; color:var(--soft); font-size:13px; font-weight:560; }
	.step[aria-current] { color:var(--ink); background:linear-gradient(105deg,color-mix(in srgb,var(--shade) 87%,var(--lit)),var(--tint)); box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lit) 36%,var(--shade)); font-weight:670; }
	.step[aria-current] span:first-child { color:var(--on-button); background:var(--button); border-color:transparent; box-shadow:0 0 12px color-mix(in srgb,var(--lit) 30%,transparent); font-weight:700; }
	.footnote { color:var(--soft); font-size:14px; width:100%; min-height:61px; padding-block:10px; gap:7px; }
	.footnote span { flex:none; }
	.footnote b { font-weight:590; color:color-mix(in srgb,var(--lit) 70%,var(--ink)); margin-left:auto; text-align:right; }
	.footnote :global(svg) { color:var(--lit); }
	.footnote:hover { color:var(--ink); }
	.reader { container-type:inline-size; overflow:hidden; scroll-margin-top:calc(var(--app-topbar-height) + 12px); outline:none; }
	.hero {
		display:flex;
		flex-direction:column;
		align-items:flex-start;
		justify-content:center;
		min-height:166px;
		padding:18px 30px;
		position:relative;
		isolation:isolate;
		--hero-bg:#262344;
		--art-width:66%;
		--art-position:7%;
		--shadow:51%;
		background:var(--hero-bg);
		border-bottom:1px solid var(--control);
		color:#f8f8ff;
	}
	.hero:before {
		content:'';
		position:absolute;
		inset:0 0 0 auto;
		width:var(--art-width);
		background:var(--art) right var(--art-position)/cover no-repeat;
		z-index:-2;
	}
	.hero:after {
		content:'';
		position:absolute;
		inset:0;
		z-index:-1;
		background:linear-gradient(90deg,var(--hero-bg) calc(100% - var(--art-width)),color-mix(in srgb,var(--hero-bg) 88%,transparent) var(--shadow),transparent min(calc(var(--shadow) + 29%),100%));
	}
	.hero.first { --hero-bg:#192b42; --art-width:63%; --art-position:4%; --shadow:42%; }
	.hero.medium { --shadow:57%; }
	.hero.long { --shadow:69%; }
	.hero.medium h2 { max-width:74%; }
	.guide :global([lang=ko]) { word-break:keep-all; }
	@media(min-width:761px) and (min-height:730px) {
		.pinned { position:sticky; top:16px; }
	}
	.which-step { color:#ffda8d; background:transparent; border:0; min-height:32px; padding:0; gap:7px; text-transform:uppercase; font-size:12px; letter-spacing:.13em; font-weight:740; }
	.which-step:hover { color:white; }
	.which-step:focus-within { outline-color:#ffda8d; }
	h2 { font:640 49px/1.06 var(--font-display); letter-spacing:-.04em; text-shadow:1px 2px 10px #16233caa; margin:3px 0 7px; text-wrap:balance; }
	.dual h2 { font-size:42px; }
	.long h2 { font-size:36px; max-width:78%; }
	.hero p { color:#d6dcff; font-size:15px; font-weight:520; text-shadow:0 1px 4px #15142f; }
	.reading { padding:22px 29px 24px; }
	.actions, .scenario-actions { justify-content:space-between; gap:6px; }
	.actions { margin-top:24px; padding-top:20px; }
	.actions button { font-size:15px; border:1px solid var(--control); border-radius:10px; padding:7px 20px; min-height:43px; font-weight:660; gap:3px; }
	.previous:enabled:hover { background:var(--hover); border-color:var(--lit); }
	.actions button.next { background:var(--button); border-color:transparent; color:var(--on-button); }
	.next:enabled:hover { background:color-mix(in srgb,var(--button) 83%,var(--ink)); }
	.actions a { color:var(--lit); font-size:14px; font-weight:550; gap:8px; min-height:40px; }
	.actions a:hover,footer a:hover,footer button:enabled:hover { text-decoration:underline; }
	.mobile,.mobile-requirements { display:none; }
	footer { margin-top:24px; grid-column:2; color:var(--muted); font-size:13px; line-height:1.65; padding:4px 4px 28px; }
	.scenario-actions { margin-bottom:10px; }
	.scenario-actions.single { justify-content:center; }
	.single :global(.copy button) { width:auto; margin:0; }
	.single :global(.copy button span) { display:inline; }
	footer button { min-height:34px; gap:4px; color:var(--soft); font-size:14px; }
	footer a { color:var(--lit); text-decoration:underline; }
	@media(prefers-reduced-motion:no-preference) {
		.step-content { animation:enter-step .16s ease-out; }
		@keyframes enter-step { from { opacity:.5; transform:translateY(3px); } }
	}
	@media(max-height:850px) and (min-width:761px) {
		.hero { min-height:132px; padding-block:12px; }
		.reading { padding:14px 21px 18px; }
		.toc { padding-top:16px; }
		.quest { margin-top:10px; }
		.dual h2 { font-size:36px; }
		.dense .step { min-height:41px; }
		.timeline.dense:not(.expanded) { max-height:369px; }
		.actions { margin-top:16px; padding-top:16px; }
	}
	@media(min-width:761px) and (max-width:1250px) {
		.guide { grid-template-columns:265px minmax(0,1fr); gap:16px; }
		.toc { padding-inline:13px; }
		.picker:not(.quest,.which-step) { padding-inline:9px; font-size:14px; }
		.actions button { padding-inline:11px; font-size:14px; }
		.reading,.hero { padding-inline:18px; }
		.hero h2 { font-size:36px; }
	}
	@media(max-width:760px) {
		.guide { display:flex; flex-direction:column; gap:14px; }
		.desktop { display:none; }
		.mobile { display:inline; }
		.mobile-requirements { display:block; color:var(--soft); font-size:13px; margin:5px 2px -7px; }
		.mobile-requirements .requirements,.mobile-requirements summary { display:flex; align-items:center; min-height:28px; gap:6px; padding:0; }
		.mobile-requirements summary { cursor:pointer; font-weight:540; list-style:none; min-height:32px; }
		.mobile-requirements summary::-webkit-details-marker { display:none; }
		.mobile-requirements details[open] summary span { display:none; }
		.mobile-requirements details[open] :global(svg:last-child) { transform:rotate(180deg); }
		.mobile-requirements details div { padding:0 4px 6px 20px; line-height:1.6; }
		.controls { gap:4px; }
		.toc { width:100%; background:none; border:none; padding:0; }
		.picker:not(.which-step) { border:1px solid var(--panel-stroke); background:var(--ui); }
		.groups .picker { min-height:38px; font-size:14px; }
		.language { min-height:37px; padding-inline:8px; gap:4px; font-size:12.5px; min-width:87px; }
		.quest { padding:8px 12px; min-height:41px; margin:8px 0 0; font-size:16px; font-weight:630; }
		.reader { width:100%; border-radius:14px; }
		.hero { min-height:105px; padding:10px 16px 13px; }
		.hero.first { --shadow:51%; --art-width:65%; }
		.hero.medium { --shadow:62%; }
		.hero.medium h2 { max-width:82%; font-size:27px; }
		.hero.long { --shadow:68%; }
		.which-step { min-height:27px; font-size:10.5px; }
		.hero h2 { font-size:32px; line-height:1.04; margin:2px 0 4px; }
		.hero.dual h2,.hero.long h2 { font-size:27px; }
		.hero p { font-size:13px; }
		.reading { padding:14px 15px 17px; }
		.actions { padding-top:14px; margin-top:16px; }
		.actions button { border-radius:9px; font-size:13px; padding-inline:11px; min-height:40px; }
		.actions a { font-size:13px; gap:6px; }
		footer { margin-top:14px; padding-inline:0; font-size:12.5px; width:100%; }
		footer button { font-size:13px; }
	}
	@media(max-width:365px) {
		.actions button { padding-inline:6px; font-size:12px; }
		.actions a { gap:3px; font-size:12px; }
		.actions a :global(svg) { display:none; }
		.controls { gap:0; margin-left:-9px; }
		.language { min-width:68px; padding-inline:3px; font-size:12px; }
		footer button { font-size:12px; }
	}
</style>
