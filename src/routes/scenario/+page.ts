import { error } from '@sveltejs/kit';
import { asset } from '$app/paths';
import { translateScenarios } from '$lib/scenario-guide.js';
import type { ScenarioGuide, ScenarioTranslation } from '$lib/types';
import type { ArchiveIndex } from '$lib/scenario-script-types';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const [response, translationResponse, speakers] = await Promise.all([
		fetch(asset('/data/scenario/index.json')),
		fetch(asset('/data/scenario/en.json')),
		// Guide text stays available if the optional portrait index is missing.
		fetch(asset('/data/scenario-script/index.json'))
			.then(async (response) => (response.ok ? (((await response.json()) as ArchiveIndex).speakers ?? {}) : {}))
			.catch(() => ({}))
	]);
	if (!response.ok || !translationResponse.ok) error(503, 'The scenario guide could not be loaded. Please try again.');
	const guide = (await response.json()) as ScenarioGuide;
	if (!guide.quests.length) error(503, 'The scenario guide is empty. Please try again later.');
	const translation = (await translationResponse.json()) as ScenarioTranslation;
	return {
		guide,
		englishQuests: translateScenarios(guide.quests, translation.strings),
		speakers: speakers as Record<string, number>
	};
};
