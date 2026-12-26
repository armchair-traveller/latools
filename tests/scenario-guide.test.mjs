import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createScenarioSearch, filterScenarios, scenarioLevel, scenarioSelection, scenarioText } from '../src/lib/scenario-guide.js';

const guide = JSON.parse(await readFile(new URL('../static/data/scenario/index.json', import.meta.url), 'utf8'));
const search = createScenarioSearch(guide.quests);

test('snapshot preserves source contents and complete ordered walkthrough', () => {
	const { schemaVersion, sourceLanguage, sourceUrl, generatedAt, snapshot, ...original } = guide;
	assert.equal(schemaVersion, 1);
	assert.equal(sourceLanguage, 'ko');
	assert.equal(sourceUrl, 'https://latale.wiki/progression/scenario');
	assert.equal(createHash('sha256').update(JSON.stringify(original)).digest('hex'), snapshot.sha256);
	assert.equal(snapshot.questCount, guide.quests.length);
	assert.equal(snapshot.stepCount, guide.quests.flatMap((quest) => quest.steps).length);
	assert.equal(guide.quests[0].name, '1. 모험의 시작');
	assert.equal(guide.quests[0].steps[0].name, '여정의 시작');
	assert.equal(guide.quests[0].steps[0].rewardItems[0].count, 1);
});

test('search finds nested NPCs, dungeons, items and prerequisites and combines filters', () => {
	const find = (query, filters = {}) => filterScenarios(guide.quests, search, { query, ...filters });
	for (const query of ['아세스', '고목나무 숲', '잘생긴 알', '튜토리얼']) {
		assert.ok(find(query).some((quest) => quest.id === 1101), query);
	}
	assert.ok(find('벨로스 아세스').some((quest) => quest.id === 1101));
	assert.ok(find('', { type: 'sub', chapter: '4' }).every((quest) => quest.type === 'sub' && quest.chapter === 4));
	assert.equal(find('this-does-not-exist').length, 0);
	assert.equal(find('아세스', { type: 'sub', chapter: '4' }).some((quest) => quest.id === 1101), false);
	assert.equal(find('  ').length, guide.quests.length);
});

test('scenario and step links restore the parent scenario, rejecting malformed or missing IDs', () => {
	assert.deepEqual(scenarioSelection('#quest-1102', guide.quests), { questId: 1102, stepId: null });
	assert.deepEqual(scenarioSelection('#step-901000003', guide.quests), { questId: 1101, stepId: 901000003 });
	const side = guide.quests.find((quest) => quest.type === 'sub' && quest.ultraLevel > 0);
	assert.equal(scenarioSelection(`#step-${side.steps[0].id}`, guide.quests).questId, side.id);
	for (const hash of ['', '#quest-0', '#quest-99999999999', '#quest-1101oops', '#step-NaN']) {
		assert.equal(scenarioSelection(hash, guide.quests), null);
	}
});

test('display preserves quantities and distinguishes Ascension levels, decoding only newlines', () => {
	assert.equal(scenarioLevel(guide.quests[0]), 'Lv. 1');
	const quest = guide.quests.find((entry) => entry.ultraLevel >= 1000);
	assert.equal(scenarioLevel(quest), `Ascension Lv. ${quest.ultraLevel.toLocaleString('en-US')}`);
	assert.equal(scenarioText('이름\\n\\n설명'), '이름\n\n설명');
	assert.equal(scenarioText('이름\\\\n설명'), '이름\n설명');
	assert.equal(scenarioText('<세레스티아> %s × 0'), '<세레스티아> %s × 0');
});

test('Global guide preserves ID-specific text and supports bilingual search', async () => {
	const { quests: english, koreanSha256, chapters } = JSON.parse(await readFile(new URL('../static/data/scenario/en.json', import.meta.url), 'utf8'));
	assert.equal(koreanSha256, guide.snapshot.sha256);
	assert.equal(chapters[4], "Witch's Night");
	assert.equal(english[0].name, '1. Adventure Begins');
	const [first, second, third] = english[0].steps;
	assert.equal(first.startPlace, 'City of Belos');
	assert.equal(first.objective, 'Talk to Ases in Belos.');
	assert.equal(first.rewardItems[0].name, 'Great Handsome Egg');
	assert.equal(second.targets.dungeons[0].name, 'Ancient Forest');
	assert.equal(third.name, "Tyr's Bow (1)");
	assert.equal(third.consumedItems[0].name, 'Serestia');
	assert.match(third.consumedItems[0].description, /Deor Tribe/);
	assert.match(third.rewardItems[0].description, /Tyr Tribe/);
	assert.match(english[0].steps[3].missionNote, /release "Serestia"/);
	const steps = english.flatMap((q) => q.steps);
	assert.equal(steps.filter((s) => s.missionNote).length, 666);
	assert.deepEqual(steps.find((s) => s.id === 163000002).targets.monsterCounts, {
		'Dark Valkyrie': 15, 'Ice Lizard': 15, 'Ice Jabberwock': 15, 'Dark Giant': 1
	});
	assert.ok(steps.every((s) => s.targets.items.every((item) => item.id > 0)));
	assert.deepEqual(steps.find((s) => s.id === 192006105).targets.items.map((item) => item.id), [190144455]);
	assert.equal(scenarioLevel(english.find((q) => q.id === 1944)), 'Ascension II Lv. 10.00');
	assert.equal(english.find((q) => q.id === 1946).name, 'Book of Champions');
	const bilingual = createScenarioSearch(english, guide.quests);
	for (const query of ['Ases', '아세스', 'Ancient Forest', '고목나무 숲', 'Belos 아세스', 'Great Handsome Egg', 'Serestia']) {
		for (const quests of [english, guide.quests]) {
			assert.ok(filterScenarios(quests, bilingual, { query }).some((quest) => quest.id === 1101), query);
		}
	}
});
