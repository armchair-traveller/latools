import { readFileSync } from 'node:fs';
import { error, json } from '@sveltejs/kit';
import { translateScenarios } from '$lib/scenario-guide.js';
import type { ScenarioGuide, ScenarioStep, DungeonEarningsCatalog } from '$lib/types';
import type { Story, ArchiveIndex, DialogueLine } from '$lib/scenario-script-types';
import type { DocumentRow, ScriptRow } from '$lib/library-search';
import type { RequestHandler } from './$types';

// Emit static indexes during the build. A player's query never goes to this route.
export const prerender = true;
export const entries = () => ['catalog', 'en', 'ko'].map((section) => ({ section }));
function read(file: string) {
	return JSON.parse(readFileSync(file, 'utf8'));
}
function terms(step: ScenarioStep) {
	return [
		step.startPlace,
		step.endPlace,
		step.startNpc,
		step.endNpc,
		step.objective,
		...step.targets.monsters,
		...[
			...step.rewardItems,
			...step.consumedItems,
			...step.grantedItems,
			...step.targets.items,
			...step.targets.dungeons
		].map((x) => x.name)
	]
		.filter(Boolean)
		.join(' ');
}
function catalog() {
	const data: DocumentRow[] = [];
	const dungeons: DungeonEarningsCatalog = read('static/data/dungeon-earnings/catalog.json');
	for (const d of dungeons.dungeons)
		data.push({
			key: 'dungeon',
			title: d.name,
			detail: 'Dungeon Earnings',
			keywords: Object.keys(d.difficulties).join(' '),
			href: '/dungeon-earnings?dungeon=' + d.id
		});
	const upgrades = read('src/lib/data/enhancement-calculator.json');
	const names = new Map<string, string>(
		upgrades.dungeons.map((d: { id: string; name: string }) => [
			d.id,
			d.name.replace(/ — Difficulty (\d)/, ' · D$1')
		])
	);
	for (const e of upgrades.equipment) {
		const detail = names.get(e.dungeonId) || e.subName;
		data.push({
			key: 'enhancement-calculator',
			title: e.name + ' · ' + e.subName,
			detail: 'Enhancement · ' + detail,
			keywords: e.subName,
			href: '/enhancement-calculator?equipment=' + encodeURIComponent(e.id)
		});
	}
	const { quests }: ScenarioGuide = read('static/data/scenario/index.json');
	const { strings } = read('static/data/scenario/en.json');
	const { speakers }: ArchiveIndex = read('static/data/scenario-script/index.json');
	const english = translateScenarios(quests, strings);
	english.forEach((q, i) =>
		q.steps.forEach((s, j) => {
			const original = quests[i].steps[j];
			const portrait = speakers[original.startNpc];
			data.push({
				key: 'scenario',
				title: s.name,
				detail: q.name.replace(/^\d+\.\s*/, '') + ' · Step ' + (j + 1),
				keywords: [terms(s), quests[i].name, original.name, terms(original)].join(' '),
				href: '/scenario#step-' + s.id,
				image: portrait ? '/npc/' + portrait + '.png' : undefined
			});
		})
	);
	return data;
}
function dialogue(korean: boolean) {
	const { index, translation }: ArchiveIndex = read('static/data/scenario-script/index.json');
	const rows: ScriptRow[] = [];
	for (const meta of index) {
		if (!korean && translation && !translation.completeStoryIds.includes(meta.id)) continue;
		const story: Story = read(
			'static/data/scenario-script/' + (korean ? 'ko/' : '') + 'stories/' + meta.id + '.json'
		);
		for (const step of story.steps) {
			const lines = new Set<string>();
			function collect(line: DialogueLine) {
				if (line.text) lines.add(line.text);
				for (const choice of line.choices ?? []) {
					lines.add(choice.text);
					choice.lines?.forEach(collect);
				}
			}
			step.scenes.forEach((scene) => scene.lines.forEach(collect));
			rows.push({
				story: story.id,
				step: step.id,
				title: story.name.replace(/^\d+\.\s*/, ''),
				text: [...lines].join('\n')
			});
		}
	}
	return rows;
}
export const GET: RequestHandler = ({ params }) => {
	if (params.section === 'catalog') return json(catalog());
	if (params.section === 'en' || params.section === 'ko')
		return json(dialogue(params.section === 'ko'));
	error(404, 'Unknown search index.');
};
