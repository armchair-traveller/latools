import type { ReadonlyURL } from '$app/state';
import {
	defaultEnhancementSelections,
	enhancementDungeons,
	enhancementEquipment,
	type EnhancementSelection
} from '../../lib/enhancement-calculator.js';

const equipment = new Map(enhancementEquipment.map((item) => [item.id, item]));

export type EnhancementPlan = {
	presetId: string | null;
	equipmentId: string;
	selections: EnhancementSelection[];
	difficultyByDungeon: Record<string, 4 | 5>;
	pointRewardsByDungeon: Record<string, boolean>;
};

export function equipmentPreset(url: ReadonlyURL) {
	const id = url.searchParams.get('equipment');
	return id && equipment.has(id) ? id : null;
}

export function createPlan(presetId: string | null): EnhancementPlan {
	const selections = presetId
		? [{ selectionId: 1, equipmentId: presetId, currentStage: 0 }]
		: defaultEnhancementSelections.map((selection) => ({ ...selection }));
	return {
		presetId,
		equipmentId: selections[0].equipmentId,
		selections,
		difficultyByDungeon: {},
		pointRewardsByDungeon: {}
	};
}

function restorePlan(presetId: string | null, raw: string | null) {
	const plan = createPlan(presetId);
	if (!raw) return plan;

	const saved = JSON.parse(raw);
	if (saved?.presetId !== presetId || !Array.isArray(saved.selections)) return plan;

	// Only restore inputs from the current catalog. Rebuild unique row IDs, including duplicates.
	const selections: EnhancementSelection[] = [];
	for (const row of saved.selections) {
		const item = equipment.get(row?.equipmentId);
		if (
			!item ||
			!Number.isInteger(row.currentStage) ||
			row.currentStage < 0 ||
			row.currentStage > item.stages.length
		)
			continue;
		selections.push({
			selectionId: selections.length + 1,
			equipmentId: item.id,
			currentStage: row.currentStage
		});
	}
	if (!selections.length && saved.selections.length) return plan;
	plan.selections = selections;
	if (equipment.has(saved.equipmentId)) plan.equipmentId = saved.equipmentId;

	for (const { baseDungeonId: id, difficulty, pointReward } of enhancementDungeons) {
		if ((difficulty === 4 || difficulty === 5) && saved.difficultyByDungeon?.[id] === difficulty) {
			plan.difficultyByDungeon[id] = difficulty;
		}
		const enabled = saved.pointRewardsByDungeon?.[id];
		if (pointReward && typeof enabled === 'boolean') plan.pointRewardsByDungeon[id] = enabled;
	}
	return plan;
}

const key = (id: string | null) => 'latale-enhancement-v1:' + (id ?? 'main');

// Each preset has its own tab-local draft. If browser storage is blocked, still keep
// plans separate while navigating between presets within the mounted calculator.
export function planSession(
	storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => sessionStorage
) {
	const pending = new Map<string, string>();
	return {
		load(presetId: string | null) {
			const name = key(presetId);
			try {
				return restorePlan(presetId, pending.get(name) ?? storage().getItem(name));
			} catch {
				return createPlan(presetId);
			}
		},
		save(plan: EnhancementPlan) {
			const name = key(plan.presetId);
			const raw = JSON.stringify(plan);
			try {
				storage().setItem(name, raw);
				pending.delete(name);
				return true;
			} catch {
				pending.set(name, raw);
				return false;
			}
		}
	};
}
