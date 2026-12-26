<script lang="ts">
	import { catalogAsset } from '#lib/catalog-asset.ts';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Signpost from '@lucide/svelte/icons/signpost';
	import Castle from '@lucide/svelte/icons/castle';
	import Info from '@lucide/svelte/icons/info';
	import { browser } from '$app/env';
	import { getAbortSignal } from 'svelte';
	import { introduction, introductions } from './scenario-excerpts';
	import * as Avatar from '#lib/components/ui/avatar/index.ts';
	import ScenarioCopy from './scenario-copy.svelte';
	import ScenarioItems from './scenario-items.svelte';
	import { scenarioText } from '#lib/scenario-guide.js';
	import type { ScenarioStep, ScenarioTravel } from '#lib/types.ts';
	import type { ReaderLanguage } from './scenario-nav';

	let {
		step,
		storyId,
		originalStep,
		language,
		speakers,
		href
	}: {
		step: ScenarioStep;
		storyId: number;
		originalStep: ScenarioStep;
		language: ReaderLanguage;
		speakers: Record<string, number>;
		href: string;
	} = $props();

	const lang = $derived(language === 'ko' ? 'ko' : 'en');
	const dual = $derived(language === 'both');
	const returns = $derived(!!(step.endNpc || step.endPlace));
	const separate = $derived(
		returns && (step.startNpc !== step.endNpc || (step.endPlace && step.startPlace !== step.endPlace))
	);
	const monsters = $derived(
		step.targets.monsters.map((name) => {
			const count = step.targets.monsterCounts?.[name];
			return count ? `${name} ×${count}` : name;
		})
	);
	const dungeons = $derived(
		step.targets.dungeons
			.map((dungeon, i) => ({ ...dungeon, original: originalStep.targets.dungeons[i] }))
			.filter(
				(dungeon) =>
					dungeon.entrance ||
					dungeon.partySize > 0 ||
					!step.travel.some((place) => place.method === 'dungeon' && place.destination === dungeon.name)
			)
	);

	// Keep the literal Korean source. Use the English guide's notation to highlight names.
	const objective = $derived.by(() => {
		const text = scenarioText(step.objective);
		if (lang === 'ko') return [{ text, highlight: false }];
		const collecting = step.targets.items.length > 0 && text.includes('<');
		return text.split(/(\[[^\]\n]+\]|"[^"\n]+"|(?:[\d,]+ )?<[^>\n]+>|「[^」\n]+」)/g).map((part, index) => {
			if (index % 2 === 0) return { text: part, highlight: false };
			return {
				text: part.replace(/^[「"\[]|[」"\]>]$|</g, ''),
				highlight: !(collecting && part.startsWith('['))
			};
		});
	});

	async function loadIntroduction(locale: 'en' | 'ko', signal: AbortSignal) {
		const directory = locale === 'ko' ? 'ko/stories' : 'stories';
		try {
			const response = await fetch(catalogAsset(`data/scenario-script/${directory}/${storyId}.json`), { signal });
			if (response.ok) {
				const speaker = locale === 'ko' ? originalStep.startNpc : step.startNpc;
				return introduction(await response.json(), step.id, speaker);
			}
		} catch {
			// Optional dialogue should never interrupt an otherwise available walkthrough.
		}
	}

	const excerpt = $derived.by(() => {
		if (!browser || !introductions.has(step.id)) return;
		const signal = getAbortSignal();
		return Promise.all([
			lang === 'en' ? loadIntroduction('en', signal) : undefined,
			lang === 'ko' || dual ? loadIntroduction('ko', signal) : undefined
		]);
	});
</script>

{#snippet actor(npc: string, place: string, original: string, label: string)}
	{const portrait = $derived(speakers[npc] ?? speakers[original])}
	<div class="actor">
		<Avatar.Root class="portrait">
			{#if portrait}<Avatar.Image src={catalogAsset(`npc/${portrait}.png`)} alt="" />{/if}
			<Avatar.Fallback class="bg-transparent text-white">{npc ? npc.slice(0, 2).toUpperCase() : '✦'}</Avatar.Fallback>
		</Avatar.Root>
		<div>
			{#if separate}<span class="label">{label}</span>{:else}<span class="sr-only"
					>{returns ? 'Start and turn in' : label}</span
				>{/if}
			{#if npc}<b {lang}>{npc}</b>{/if}
			{#if place}<small {lang}><MapPin size={14} />{place}</small>{/if}
		</div>
	</div>
{/snippet}

{#snippet path(travel: ScenarioTravel, textLanguage: string)}
	<ol class="path" lang={textLanguage}>
		{#each travel.steps as instruction, n (n)}
			<li>
				{#if n}<ChevronRight size={14} />{/if}
				{#if !n && instruction === 'H'}<kbd>{instruction}</kbd>{:else}{scenarioText(instruction)}{/if}
			</li>
		{/each}
	</ol>
{/snippet}

<div class="actors">
	{#if step.startNpc || step.startPlace}
		{@render actor(step.startNpc, step.startPlace, originalStep.startNpc, 'Start')}
	{/if}
	{#if separate}
		{@render actor(step.endNpc, step.endPlace, originalStep.endNpc, 'Turn in')}
	{/if}
	<div class={['share', { full: !dual && !separate }]}><ScenarioCopy {href} /></div>
</div>

{#if step.objective}
	<section class="objective" aria-label="Objective">
		<p {lang}>{#each objective as part, i (i)}{#if part.highlight}<b>{part.text}</b>{:else}{part.text}{/if}{/each}</p>
		{#if dual}<p class="korean" lang="ko">{scenarioText(originalStep.objective)}</p>{/if}
	</section>
{/if}

{#if step.targets.monsters.length}
	<h3>Monsters</h3>
	<p class="detail" {lang}>{monsters.join(' · ')}</p>
	{#if dual}<p class="korean" lang="ko">{originalStep.targets.monsters.join(' · ')}</p>{/if}
{/if}

{#if dungeons.length}
	<h3>Dungeons</h3>
	{#each dungeons as dungeon, n (n)}
		<p class="detail">
			<b {lang}>{dungeon.name}</b>
			{#if dual}<span lang="ko">{dungeon.original.name}</span>{/if}
			{#if dungeon.entrance}
				· Entrance <span {lang}>{dungeon.entrance}</span>
				{#if dual}<span lang="ko">{dungeon.original.entrance}</span>{/if}{/if}
			{#if dungeon.partySize > 0}
				· Party size {dungeon.partySize}{/if}
		</p>
	{/each}
{/if}

<ScenarioItems {step} {originalStep} {language} />

{#if step.travel.length}
	<section aria-label="Travel">
		{#if step.travel.length > 1}<h3>
				Getting there <span class="trim" aria-hidden="true">✦<i></i><small>✦</small></span>
			</h3>{/if}
		{#each step.travel as travel, i (i)}
			<div class="way">
				<div class="icon">
					{#if travel.method === 'dungeon'}<Castle size={18} />{:else}<Signpost size={18} />{/if}
				</div>
				<div class="route">
					<b {lang}>{travel.destination}</b>
					{@render path(travel, lang)}
				</div>
			</div>
		{/each}
	</section>
{/if}

{#if step.missionNote || step.notes.length}
	<aside aria-label="Notes">
		<Info size={18} />
		<div>
			{#if step.missionNote}<p {lang}>{scenarioText(step.missionNote).trim()}</p>{/if}
			{#each step.notes as note, i (i)}
				<p {lang}>{scenarioText(note)}</p>
				{#if dual}<p class="korean" lang="ko">{scenarioText(originalStep.notes[i])}</p>{/if}
			{/each}
		</div>
	</aside>
{/if}

<ScenarioItems {step} {originalStep} {language} rewards />

{#if excerpt}
	{#await excerpt then [english, korean]}
		{#if english || korean}
			<blockquote>
				{#if english}<p>“{scenarioText(english).replaceAll("'", '’')}”</p>{/if}
				{#if korean}<p lang="ko">“{scenarioText(korean)}”</p>{/if}
				<cite {lang}>{step.startNpc}</cite>
			</blockquote>
		{/if}
	{/await}
{/if}

<style>
	.actors, .actor, small, h3, .trim, .way, .path, .path li, aside { display:flex; align-items:center; }
	.actors { gap:18px; }
	.actor { gap:13px; }
	.actor :global(.portrait) { width:59px; height:59px; border:2px solid #a9a0d7; background:linear-gradient(135deg,#776795,#444476); }
	.actor b { display:block; font-size:19px; line-height:1.3; font-weight:690; }
	.actor small { color:var(--soft); font-size:14px; margin-top:3px; gap:4px; }
	.label { display:block; color:var(--lit); font-size:12px; font-weight:610; }
	.share { margin-left:auto; }
	.objective { font-size:19px; color:color-mix(in srgb,var(--ink) 82%,var(--soft)); line-height:1.56; margin:18px 0 22px; font-weight:460; letter-spacing:-.01em; text-wrap:balance; white-space:pre-line; }
	.objective b { color:var(--warm); font-weight:650; }
	.objective:has(.korean) { margin:15px 0 7px; }
	.korean,.detail { color:var(--soft); font-size:15px; line-height:1.65; white-space:pre-line; }
	.korean { margin-top:7px; font-weight:510; }
	.detail { margin:4px 0; }
	h3 { gap:9px; font-size:18px; font-weight:680; letter-spacing:-.02em; line-height:1.3; margin:18px 0 8px; }
	.trim { gap:5px; color:var(--warm); font-size:14px; }
	.trim i { width:28px; height:1px; opacity:.6; background:linear-gradient(to right,var(--warm),transparent); }
	.trim small { font-size:7px; }
	.way { gap:12px; min-height:45px; padding:6px 0; }
	.icon { flex-shrink:0; display:grid; place-items:center; width:32px; height:32px; border-radius:9px; background:var(--tint); color:var(--lit); }
	.route { flex:1; display:grid; grid-template-columns:136px minmax(0,1fr); align-items:center; gap:12px; font-size:15px; line-height:1.45; }
	.route b { font-weight:620; }
	.path { color:color-mix(in srgb,var(--soft) 60%,var(--ink)); flex-wrap:wrap; column-gap:9px; row-gap:4px; }
	.path li { gap:9px; white-space:pre-line; }
	.path :global(svg), .actor :global(svg), aside :global(svg) { flex-shrink:0; color:var(--soft); }
	kbd { font:inherit; line-height:20px; font-size:14px; padding-inline:7px; border:1px solid var(--control); background:var(--subtle); border-radius:5px; }
	aside { gap:10px; color:var(--soft); background:var(--subtle); margin:18px 0; padding:14px; border-radius:12px; line-height:1.55; white-space:pre-line; }
	blockquote { margin-top:20px; background:linear-gradient(110deg,var(--tint),color-mix(in srgb,var(--subtle) 60%,var(--ui))); padding:16px 20px; border-radius:0 10px 10px 0; border-left:3px solid color-mix(in srgb,var(--lit) 76%,var(--ui)); }
	blockquote p { font:italic 490 20px/1.37 var(--font-italic); color:color-mix(in srgb,var(--ink) 88%,var(--lit)); }
	blockquote p[lang=ko] { font:500 16px/1.65 var(--font-sans); }
	cite { display:block; font:590 13px var(--font-sans); color:var(--lit); margin-top:6px; }
	@media(max-height:850px) and (min-width:761px) {
		.objective { margin:12px 0 14px; font-size:18px; }
		blockquote { margin-top:11px; padding:11px 16px; }
		.way { min-height:39px; padding:3px 0; }
		h3 { margin-top:12px; }
	}
	@media(max-width:980px) {
		.actors:has(.actor:nth-child(2)) { display:grid; grid-template-columns:minmax(0,1fr) auto; row-gap:9px; }
		.share { grid-column:2; grid-row:1; }
		.route { grid-template-columns:minmax(0,1fr); gap:3px; }
		.icon { align-self:flex-start; }
	}
	@media(min-width:380px) and (max-width:760px) {
		.share.full :global(button) { width:auto; margin:0; gap:6px; font-size:13px; }
		.share.full :global(button span) { display:inline; }
	}
	@media(max-width:760px) {
		.actor { gap:9px; }
		.actor :global(.portrait) { width:44px; height:44px; }
		.actor b { font-size:16px; }
		.actor small { font-size:13px; margin-top:1px; }
		.objective,.objective:has(.korean) { margin:9px 0 11px; font-size:16px; line-height:1.48; text-wrap:pretty; }
		.korean,.detail { font-size:13px; line-height:1.55; }
		h3 { font-size:16px; margin:13px 0 4px; }
		.way { gap:9px; padding:4px 0; }
		.way:only-child { padding-block:0; }
		.icon { width:28px; height:28px; }
		.route { font-size:14px; }
		.path,.path li { font-size:13px; gap:6px; }
		.path:has(li:only-child) li { font-size:14px; }
		kbd { line-height:18px; font-size:12px; }
		blockquote { margin-top:11px; padding:10px 12px; }
		blockquote p { font-size:17px; line-height:1.28; letter-spacing:.01em; }
		blockquote p[lang=ko] { font-size:13px; }
		cite { font-size:12px; margin-top:4px; }
	}
</style>
