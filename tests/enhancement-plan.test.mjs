import test from 'node:test';
import assert from 'node:assert/strict';
import {
	calculateEnhancement,
	defaultEnhancementSelections,
	enhancementEquipment
} from '../src/lib/enhancement-calculator.js';
import {
	planSession,
	equipmentPreset,
	createPlan
} from '../src/routes/enhancement-calculator/plan.ts';

function storage() {
	const entries = new Map();
	return () => ({
		getItem: (key) => entries.get(key) ?? null,
		setItem: (key, raw) => entries.set(key, raw)
	});
}

const preset = (search) =>
	equipmentPreset(new URL('/enhancement-calculator' + search, 'http://localhost'));

test('every linked preset seeds the calculator itself and its picker', () => {
	for (const item of enhancementEquipment) {
		const id = preset('?equipment=' + item.id);
		assert.equal(id, item.id);
		const plan = createPlan(id);
		assert.equal(plan.equipmentId, item.id);
		assert.deepEqual(plan.selections, [{ selectionId: 1, equipmentId: item.id, currentStage: 0 }]);
	}
	const linked = createPlan(preset('?equipment=weapon-transcend'));
	const result = calculateEnhancement(linked.selections);
	assert.equal(result.totalRuns, 8);
	assert.equal(result.totalEly, 200_000_000);
	assert.equal(result.dungeons[0].baseDungeonId, 'pleroma');
	assert.equal(result.dungeons[0].difficulty, 5);
});

test('absent and invalid preset IDs use the main plan without creating arbitrary drafts', () => {
	for (const search of [
		'',
		'?equipment=',
		'?equipment=constructor',
		'?equipment=__proto__',
		'?equipment=nope'
	]) {
		const id = preset(search);
		assert.equal(id, null);
		assert.deepEqual(createPlan(id).selections, defaultEnhancementSelections);
	}
});

test('separate plans retain duplicates, stages, picker, difficulty, rewards and explicit empty selections', () => {
	const data = storage();
	const drafts = planSession(data);
	const main = drafts.load(null);
	main.selections[0].currentStage = 12;
	main.equipmentId = 'weapon';
	main.selections.push({ selectionId: 2, equipmentId: 'weapon', currentStage: 2 });
	main.difficultyByDungeon.pleroma = 5;
	main.pointRewardsByDungeon.pleroma = true;
	assert.ok(drafts.save(main));

	const linked = drafts.load('weapon-transcend');
	linked.selections.push({ ...linked.selections[0], selectionId: 2 });
	assert.ok(drafts.save(linked));
	const other = drafts.load('weapon');
	other.selections = [];
	assert.ok(drafts.save(other));
	const reloaded = planSession(data);
	assert.deepEqual(reloaded.load(null), main);
	assert.deepEqual(reloaded.load('weapon-transcend'), linked);
	assert.deepEqual(reloaded.load('weapon'), other);
	assert.deepEqual(createPlan(null).selections, defaultEnhancementSelections);
});

test('corrupt or mismatched stored data cannot override the requested preset', () => {
	const data = storage();
	const key = 'latale-enhancement-v1:weapon-transcend';
	const linked = createPlan('weapon-transcend');
	for (const raw of [
		'{',
		'null',
		'[]',
		JSON.stringify(createPlan(null)),
		JSON.stringify({
			...linked,
			selections: [null, { equipmentId: 'weapon-transcend', currentStage: 999 }]
		})
	]) {
		data().setItem(key, raw);
		assert.deepEqual(planSession(data).load('weapon-transcend'), linked);
	}
	data().setItem(
		key,
		JSON.stringify({
			...linked,
			equipmentId: 'constructor',
			selections: [
				linked.selections[0],
				{ ...linked.selections[0], currentStage: '1' },
				{ ...linked.selections[0], currentStage: -1 },
				linked.selections[0]
			],
			difficultyByDungeon: { pleroma: '5', unknown: 4 },
			pointRewardsByDungeon: { pleroma: 'true', unknown: true }
		})
	);
	const restored = planSession(data).load('weapon-transcend');
	assert.deepEqual(restored, {
		...linked,
		selections: [linked.selections[0], { ...linked.selections[0], selectionId: 2 }]
	});
});

test('storage access denied leaves all in-page drafts editable and independent', () => {
	const drafts = planSession(() => {
		throw new Error('Access denied');
	});
	const main = drafts.load(null);
	main.selections[0].currentStage = 5;
	assert.equal(drafts.save(main), false);
	assert.deepEqual(drafts.load('weapon-transcend'), createPlan('weapon-transcend'));
	assert.deepEqual(drafts.load(null), main);
});
