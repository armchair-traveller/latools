<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { remember } from '#lib/library.svelte.ts';
	import ScenarioReader from '#lib/components/scenario-reader.svelte';
	import * as Empty from '#lib/components/ui/empty/index.ts';
	import ScenarioStep from '#lib/components/scenario-step.svelte';
	import { guideLink, titleFor, type ScenarioFilter, type ReaderLanguage } from '#lib/components/scenario-nav.ts';
	import {
		createScenarioSearch,
		filterScenarios,
		scenarioLevel,
		scenarioSelection,
		scenarioText
	} from '#lib/scenario-guide.js';
	import type { ScenarioQuest } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});

	const requested = $derived(page.url.searchParams.get('lang'));
	const language: ReaderLanguage = $derived(requested === 'ko' || requested === 'both' ? requested : 'en');
	const guide = $derived(data.guide);
	const entries = $derived(
		data.english.quests.map((quest, i) => ({
			...quest,
			originalName: guide.quests[i].name,
			stepCount: quest.steps.length,
			levelLabel: scenarioLevel(quest)
		}))
	);
	const quests = $derived(language === 'ko' ? guide.quests : data.english.quests);
	// URL fragments are available only after hydration.
	const selection = $derived(mounted ? scenarioSelection(page.url.hash, quests) : null);
	const position = $derived(
		Math.max(
			0,
			quests.findIndex((entry) => entry.id === selection?.questId)
		)
	);
	const current = $derived(quests[position]);
	const original = $derived(guide.quests[position]);
	const index = $derived(
		Math.max(
			0,
			current.steps.findIndex((step) => step.id === selection?.stepId)
		)
	);
	const step = $derived(current.steps[index]);
	const originalStep = $derived(original.steps[index]);
	const href = $derived(resolve(guideLink(language, current.id, step?.id)));
	function prerequisite(value: string, lang: 'en' | 'ko') {
		const text = scenarioText(value);
		const match = /\[([^\]]+)\]/.exec(text);
		const candidates = match ? entries.filter((entry) => titleFor(entry, lang) === match[1]) : [];
		// Only cross-link unambiguous full scenario titles, never partial step or item names.
		if (!match || candidates.length !== 1 || candidates[0].id === current.id) return { text, lang };
		return {
			text: text.slice(0, match.index),
			lang,
			title: match[1],
			id: candidates[0].id,
			suffix: text.slice(match.index + match[0].length)
		};
	}
	const requirements = $derived([
		...current.requirements.map((text) => prerequisite(text, language === 'ko' ? 'ko' : 'en')),
		...(language === 'both' ? original.requirements.map((text) => prerequisite(text, 'ko')) : [])
	]);

	const searchIndex = $derived(createScenarioSearch(data.english.quests, guide.quests));
	// Index each step with its parent title, using the same nested field matching as the guide.
	function stepsOf(quests: ScenarioQuest[]) {
		return quests.flatMap((quest) => quest.steps.map((step) => ({ ...quest, id: step.id, steps: [step] })));
	}
	const stepIndex = $derived(createScenarioSearch(stepsOf(data.english.quests), stepsOf(guide.quests)));
	function search(filters: ScenarioFilter) {
		const matchingIds = new Set(filterScenarios(quests, searchIndex, filters).map((quest) => quest.id));
		const hits = entries.filter((entry) => matchingIds.has(entry.id));
		if (!filters.query.trim()) return hits;
		return hits.map((hit) => {
			const quest = quests.find((quest) => quest.id === hit.id)!;
			const matches = filterScenarios(stepsOf([quest]), stepIndex, filters).map((match) => match.steps[0]);
			return { ...hit, matches: matches.length === quest.steps.length && matches.length > 1 ? [] : matches };
		});
	}

	$effect(() => {
		if (!mounted || !step) return;
		const portrait = data.speakers[step.startNpc] ?? data.speakers[originalStep.startNpc] ?? data.speakers[originalStep.endNpc];
		remember('scenario', {
			title: step.name,
			detail: `Chapter ${current.chapter} · Step ${index + 1} of ${current.steps.length}`,
			href,
			image: portrait ? '/npc/' + portrait + '.png' : undefined
		});
	});
</script>

<svelte:head>
	<title>Scenario Guide · LaTale Tools</title>
	<meta
		name="description"
		content="Follow LaTale’s main and side scenarios step by step in English or Korean. Find quest NPCs, travel routes, items, and rewards."
	/>
	<meta property="og:title" content="LaTale Scenario Guide" />
	<meta
		property="og:description"
		content="Find quest NPCs, travel routes, required items and rewards in English or Korean."
	/>
</svelte:head>

<ScenarioReader
	{entries}
	scenarioId={current.id}
	steps={current.steps}
	{index}
	{language}
	{requirements}
	{search}
	originalStep={language === 'both' ? originalStep?.name : undefined}
	chapterNames={language === 'ko' ? undefined : data.english.chapters}
	source={guide.sourceUrl + '#quest-' + current.id}
	credit={`${entries.length} scenarios · ${guide.snapshot.stepCount.toLocaleString('en-US')} steps · English quest text from LaTale Global (${data.english.updated}). Korean text and supplemental walkthrough directions from RamuWiki. LaTale content belongs to Actoz Soft and its respective rights holders.`}
>
	{#if step}
		<ScenarioStep storyId={current.id} {step} {originalStep} {language} {href} speakers={data.speakers} />
	{:else}
		<Empty.Root>
			<Empty.Header>
				<Empty.Title>No walkthrough steps available</Empty.Title>
				<Empty.Description>Choose another scenario or check the original guide.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{/if}
</ScenarioReader>
