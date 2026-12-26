import type { ScenarioType } from '#lib/types.ts';

export type ReaderLanguage = 'en' | 'ko' | 'both';
export type ReaderStep = { id: number; name: string };
export type ScenarioEntry = {
	id: number;
	name: string;
	originalName?: string;
	chapter: number;
	type: ScenarioType;
	levelLabel: string;
	stepCount: number;
};
export type ScenarioFilter = { query: string; type: ScenarioType | 'all'; chapter: string };
export type ScenarioResult = ScenarioEntry & { matches?: ReaderStep[] };

export function guideLink(language: ReaderLanguage, id: number, stepId?: number) {
	const anchor = stepId === undefined ? (`#quest-${id}` as const) : (`#step-${stepId}` as const);
	return language === 'en' ? (`/scenario${anchor}` as const) : (`/scenario?lang=${language}${anchor}` as const);
}

export function scriptLink(language: ReaderLanguage, id: number, stepId?: number) {
	const params = new URLSearchParams({ story: String(id) });
	if (stepId !== undefined) params.set('step', String(stepId));
	if (language === 'ko') params.set('lang', language);
	return `/scenario-script?${params}` as const;
}

export function titleFor(entry: ScenarioEntry, language: ReaderLanguage) {
	return (language === 'ko' ? entry.originalName || entry.name : entry.name).replace(/^\d+\.\s*/, '');
}
