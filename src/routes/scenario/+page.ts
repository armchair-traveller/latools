import { error } from '@sveltejs/kit';
import { asset } from '$app/paths';
import type { ScenarioGuide, GlobalScenarioGuide } from '#lib/types.ts';
import type { ArchiveIndex } from '#lib/scenario-script-types.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const [original, global, speakers] = await Promise.all([
		fetch(asset('data/scenario/index.json')),
		fetch(asset('data/scenario/en.json')),
		// Guide text stays available if the optional portrait index is missing.
		fetch(asset('data/scenario-script/index.json'))
			.then(async (response) => (response.ok ? ((await response.json()) as ArchiveIndex).speakers : {}))
			.catch(() => ({}))
	]);
	if (!original.ok || !global.ok) error(503, 'The scenario guide could not be loaded. Please try again.');
	const guide = (await original.json()) as ScenarioGuide;
	const english = (await global.json()) as GlobalScenarioGuide;
	if (!english.quests.length || english.koreanSha256 !== guide.snapshot.sha256) {
		error(503, 'The scenario guide is being updated. Please try again.');
	}
	return { guide, english, speakers: speakers as Record<string, number> };
};
