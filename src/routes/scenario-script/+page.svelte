<script lang="ts">
	import { resolve } from '$app/paths';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import BookOpenText from '@lucide/svelte/icons/book-open-text';
	import { remember } from '#lib/library.svelte.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import * as Empty from '#lib/components/ui/empty/index.ts';
	import ScenarioDialogue from '#lib/components/scenario-dialogue.svelte';
	import ScenarioReader from '#lib/components/scenario-reader.svelte';
	import ScenarioCopy from '#lib/components/scenario-copy.svelte';
	import { guideLink, scriptLink, titleFor, type ScenarioFilter } from '#lib/components/scenario-nav.ts';
	import { filterScriptStories, scenarioScriptText, scriptLevel, scriptPortrait } from '#lib/scenario-script.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const archive = $derived(data.archive);
	const story = $derived(data.story);
	const language = $derived(data.language === 'ko' ? 'ko' : 'en');
	const entries = $derived(archive.index.map((entry) => ({ ...entry, levelLabel: scriptLevel(entry) })));
	const current = $derived(entries.find((entry) => entry.id === story.id)!);
	const index = $derived(
		Math.max(
			0,
			story.steps.findIndex((step) => step.id === data.stepId)
		)
	);
	const step = $derived(story.steps[index]);
	const countKey = $derived(language === 'ko' ? 'originalLineCount' : 'lineCount');
	const lineCount = $derived(archive.index.reduce((total, entry) => total + entry[countKey], 0));
	const href = $derived(resolve(scriptLink(language, story.id, step?.id)));
	let playerName = $state('');

	function search(filters: ScenarioFilter) {
		return filterScriptStories(archive.index, filters).map((entry) => ({ ...entry, levelLabel: scriptLevel(entry) }));
	}

	function jumpToScene(event: Event & { currentTarget: HTMLSelectElement }) {
		const scene = document.getElementById('scene-' + event.currentTarget.value);
		if (!scene) return;
		scene.scrollIntoView({ block: 'start' });
		scene.focus({ preventScroll: true });
		event.currentTarget.value = '';
	}

	$effect(() => {
		const portrait = step?.scenes[0]?.lines.map((line) => scriptPortrait(line, archive.speakers)).find(Boolean);
		remember('scenario-script', {
			title: step?.name ?? titleFor(current, language),
			detail: step
				? `Chapter ${story.chapter} · Step ${index + 1} of ${story.steps.length}`
				: `Chapter ${story.chapter}`,
			href,
			image: portrait ? '/npc/' + portrait + '.png' : undefined
		});
	});
</script>

<svelte:head>
	<title>Scenario Scripts · LaTale Tools</title>
	<meta
		name="description"
		content="Read LaTale’s main and side scenario scripts in English, with character portraits, dialogue choices, and the original Korean text."
	/>
	<meta property="og:title" content="LaTale Scenario Scripts" />
	<meta
		property="og:description"
		content="Explore LaTale’s story, one conversation at a time. Search the English dialogue archive by story and chapter."
	/>
</svelte:head>

<ScenarioReader
	{entries}
	scenarioId={story.id}
	steps={story.steps}
	{index}
	{language}
	{search}
	source={archive.koreanSourceUrl}
	credit={`${entries.length} stories · ${lineCount.toLocaleString('en-US')} dialogue lines · English dialogue from LaTale Global (${archive.updated}). Korean text from RamuWiki. LaTale content belongs to Actoz Soft and its respective rights holders.`}
	chapterNames={language === 'ko' ? archive.originalChapters : archive.chapters}
	extra={current[countKey].toLocaleString('en-US') + ' dialogue lines'}
	script
>
	{#if step}
		<div class="script-controls">
			<label for="player-name">Character name</label>
			<Input
				id="player-name"
				placeholder="Adventurer"
				maxlength={40}
				autocomplete="off"
				bind:value={playerName}
				class="h-10 max-w-45 min-w-0 border-[var(--control)] bg-[var(--field)] text-base"
			/>
			<div class="share">
				<a
					href={resolve(guideLink(language, story.id, step.id))}
					aria-label="Open the guide for this step"
					title="Open guide"><BookOpen size={16} /><span>Guide</span></a
				>
				<ScenarioCopy {href} />
			</div>
		</div>
		{#if step.objective}
			<p class="objective" lang={language}>{scenarioScriptText(step.objective, playerName)}</p>
		{/if}
		{#each step.scenes as scene, n (step.id + '-' + scene.id + '-' + n)}
			<section id={'scene-' + n} aria-label={'Scene ' + (n + 1)} tabindex="-1">
				<header>
					<h3>Scene {String(n + 1).padStart(2, '0')}</h3>
					{#if !n && step.scenes.length > 1}
						<select aria-label="Jump to a scene" onchange={jumpToScene}>
							<option value="" selected>{step.scenes.length} scenes</option>
							{#each step.scenes as entry, i (entry.id + '-' + i)}<option value={i}>Scene {i + 1}</option>{/each}
						</select>
					{/if}
				</header>
				<ScenarioDialogue
					lines={scene.lines}
					speakers={archive.speakers}
					{playerName}
					{language}
					sceneId={story.id + '-' + step.id + '-' + scene.id + '-' + n}
				/>
			</section>
		{:else}
			<Empty.Root>
				<Empty.Header>
					<Empty.Media variant="icon"><BookOpenText /></Empty.Media>
					<Empty.Title>No dialogue in this step</Empty.Title>
					<Empty.Description>Continue to the next step to keep reading.</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{/each}
	{/if}
</ScenarioReader>

<style>
	.script-controls,header { display:flex; align-items:center; gap:12px; }
	label, select { color:var(--soft); font-size:14px; font-weight:560; white-space:nowrap; }
	.share,.share a { display:flex; align-items:center; }
	.share { margin-left:auto; gap:18px; flex:none; white-space:nowrap; }
	.share a { gap:7px; color:var(--lit); font-size:14px; font-weight:550; min-height:34px; }
	.share a:hover { text-decoration:underline; }
	.objective { white-space:pre-line; color:var(--soft); font-size:16px; margin:20px 0; line-height:1.55; max-width:67ch; text-wrap:pretty; }
	section { margin-block:20px 32px; scroll-margin-top:calc(var(--app-topbar-height) + 10px); }
	header { margin-bottom:18px; }
	h3 { flex:none; color:var(--warm); font-weight:720; font-size:12px; text-transform:uppercase; letter-spacing:.11em; }
	select { cursor:pointer; background:var(--field); border:1px solid var(--panel-stroke); border-radius:8px; padding:6px 8px; }
	header:after { content:''; flex:1; height:1px; background:linear-gradient(90deg,var(--control),transparent); }
	@container(max-width:380px) {
		.script-controls :global(.copy button span) { display:none; }
		.script-controls :global(.copy button) { margin-right:0; }
	}
	@container(max-width:550px) {
		.script-controls { gap:8px; }
		.share { gap:1px; }
		.share a { justify-content:center; min-width:32px; }
		.share span { display:none; }
		label { font-size:13px; }
		.objective { font-size:14px; margin:14px 0; }
		header { margin-bottom:16px; }
		h3 { font-size:11px; }
		select { font-size:13px; }
	}
</style>
