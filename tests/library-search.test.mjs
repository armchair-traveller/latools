import test from 'node:test';
import assert from 'node:assert/strict';
import { matchLibrary } from '../src/lib/library-search.ts';
import { tools, getActiveTool, getCategory, toolSuffix } from '../src/lib/tool-navigation.ts';

const catalog = [
	{
		key: 'dungeon',
		title: 'Pleroma',
		detail: 'Dungeon Earnings',
		keywords: 'D4 D5',
		href: '/dungeon-earnings?dungeon=pleroma'
	},
	{
		key: 'enhancement-calculator',
		title: 'Weapon / Spirit Stone · Transcendence',
		detail: 'Enhancement · Pleroma · D5',
		href: '/enhancement-calculator?equipment=weapon-transcend'
	},
	{
		key: 'scenario',
		title: 'The Flower Girl',
		detail: 'A New Adventure · Step 2',
		keywords: '꽃 파는 소녀',
		href: '/scenario#step-901000002'
	}
];

test('every registered tool is searchable and maps to its category and route', () => {
	assert.equal(new Set(tools.map((t) => t.key)).size, tools.length);
	for (const tool of tools) {
		assert.equal(getActiveTool(tool.href), tool);
		assert.ok(getCategory(tool.category));
		assert.ok(
			matchLibrary(tool.label, [], [], [], false).Tools.some((row) => row.href === tool.href)
		);
	}
});

test('a difficulty search links the right run and keeps enhancements distinct', () => {
	const rows = matchLibrary('d5   pleroma ', catalog, [], [], false);
	assert.deepEqual(
		rows.Tools.map((r) => r.href),
		[catalog[0].href + '&difficulty=D5', catalog[1].href]
	);
	assert.deepEqual(
		matchLibrary('Pleroma D4', catalog, [], [], false).Tools.map((r) => r.href),
		[catalog[0].href + '&difficulty=D4']
	);
	assert.equal(matchLibrary('Pleroma', catalog, [], [], false).Tools[0].href, catalog[0].href);
});

test('guide links keep the step anchor and respect the reading language', () => {
	const english = matchLibrary('flower', catalog, [], [], false);
	assert.equal(english.Quests[0].href, catalog[2].href);
	assert.equal(
		matchLibrary('소녀', catalog, [], [], true).Quests[0].href,
		'/scenario?lang=both#step-901000002'
	);
	assert.equal(
		matchLibrary('flower', catalog, [], [], false, 'ko').Quests[0].href,
		'/scenario?lang=ko#step-901000002'
	);
});

test('local saves only appear on matching queries, and dialogue deep-links the original line', () => {
	const saves = [
		{
			key: 'specification',
			title: 'Guild test',
			detail: 'Saved build',
			href: '/spec-analyzer?build=abc'
		}
	];
	const scripts = [
		{
			story: 1101,
			step: 901000002,
			title: 'Introduction',
			text: 'First line\n꽃 파는 소녀\nLast line'
		}
	];
	assert.deepEqual(matchLibrary('guild', catalog, scripts, saves, false).Tools, saves);
	assert.ok(!matchLibrary('', catalog, scripts, saves, false).Tools.includes(saves[0]));
	const result = matchLibrary('소녀', catalog, scripts, saves, true);
	assert.equal(result.Dialogue[0].title, '“꽃 파는 소녀”');
	assert.equal(result.Dialogue[0].href, '/scenario-script?story=1101&step=901000002&lang=ko');
});

test('saved activity can only restore anchors and parameters within its original tool', () => {
	const guide = tools.find((t) => t.key === 'scenario');
	assert.equal(
		toolSuffix(guide, '/scenario?lang=both#step-901000002'),
		'?lang=both#step-901000002'
	);
	for (const other of [
		'/scenario-script',
		'/scenario/../flash-sale',
		'//example.com',
		'https://example.com/scenario',
		undefined
	]) {
		assert.equal(toolSuffix(guide, other), '');
	}
});
