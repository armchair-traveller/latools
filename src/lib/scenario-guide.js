/** @import * as api from './scenario-guide.d.ts' */

/**
 * Decode game text line breaks only for display.
 * @type {typeof api.scenarioText}
 */
export function scenarioText(value) {
	return value.replace(/\\+r\\+n|\\+n/g, '\n');
}

/** @type {typeof api.scenarioLevel} */
export function scenarioLevel({ level, ultraLevel = 0 }) {
	if (ultraLevel >= 10000) return `Ascension II Lv. ${((ultraLevel - 10000) / 100).toFixed(2)}`;
	return ultraLevel > 0
		? `Ascension Lv. ${ultraLevel.toLocaleString('en-US')}`
		: `Lv. ${level.toLocaleString('en-US')}`;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function searchableText(value) {
	if (typeof value === 'string') return value;
	if (Array.isArray(value)) return value.map(searchableText).join(' ');
	if (value && typeof value === 'object') return Object.values(value).map(searchableText).join(' ');
	return '';
}

/** @type {typeof api.createScenarioSearch} */
export function createScenarioSearch(quests, alternateQuests = []) {
	const alternate = new Map(alternateQuests.map((quest) => [quest.id, searchableText(quest)]));
	return new Map(quests.map((quest) => [quest.id, `${searchableText(quest)} ${alternate.get(quest.id) ?? ''}`.normalize('NFKC').toLocaleLowerCase()]));
}

/** @type {typeof api.filterScenarios} */
export function filterScenarios(quests, searchIndex, { query = '', type = 'all', chapter = 'all' } = {}) {
	const terms = query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
	return quests.filter((quest) =>
		(type === 'all' || quest.type === type) &&
		(chapter === 'all' || String(quest.chapter) === chapter) &&
		terms.every((term) => searchIndex.get(quest.id)?.includes(term))
	);
}

/**
 * Resolve both shared scenarios and individual steps, including on a fresh visit.
 * @type {typeof api.scenarioSelection}
 */
export function scenarioSelection(hash, quests) {
	const match = /^#(quest|step)-(\d+)$/.exec(hash);
	if (!match) return null;
	const id = Number(match[2]);
	const quest = match[1] === 'quest'
		? quests.find((entry) => entry.id === id)
		: quests.find((entry) => entry.steps.some((step) => step.id === id));
	return quest ? { questId: quest.id, stepId: match[1] === 'step' ? id : null } : null;
}
