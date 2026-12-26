import type { ScenarioQuest, ScenarioType } from './types.ts';

export function scenarioText(value: string): string;
export function scenarioLevel(quest: { level: number; ultraLevel?: number }): string;
export function createScenarioSearch(quests: ScenarioQuest[], alternateQuests?: ScenarioQuest[]): Map<number, string>;
export function filterScenarios(
	quests: ScenarioQuest[],
	searchIndex: Map<number, string>,
	filters?: { query?: string; type?: ScenarioType | 'all'; chapter?: string }
): ScenarioQuest[];
export function scenarioSelection(hash: string, quests: ScenarioQuest[]): { questId: number; stepId: number | null } | null;
