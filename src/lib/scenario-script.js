/** @import * as api from './scenario-script.d.ts' */

/**
 * Substitute as literal text because character names may contain dollar signs or markup.
 * @type {typeof api.scenarioScriptText}
 */
export function scenarioScriptText(value, playerName = '') {
	const name = playerName.trim() || 'Adventurer';
	return value.replace(/\\+r\\+n|\\+n/g, '\n').replace(/%s/gi, () => name);
}

/** @type {typeof api.scriptSpeakerName} */
export function scriptSpeakerName(line, playerName = '', language = 'en') {
	const speaker = line.speaker?.trim();
	if (!speaker) return language === 'ko' ? '내레이션' : 'Narrator';
	// This player turn has a truncated name token in the client.
	if (line.id === 221010517 && speaker === '%') return scenarioScriptText('%s', playerName);
	return scenarioScriptText(speaker, playerName);
}

/** @type {typeof api.scriptPortrait} */
export function scriptPortrait(line, speakers) {
	if (!line.speaker || /^\s*%s?\s*$/i.test(line.speaker)) return undefined;
	return line.portraitId ?? speakers[line.speaker];
}

export { scenarioLevel as scriptLevel } from './scenario-guide.js';

/** @type {typeof api.filterScriptStories} */
export function filterScriptStories(stories, { query = '', type = 'all', chapter = 'all' } = {}) {
	const terms = query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
	return stories.filter((story) => {
		const text = `${story.name} ${story.originalName ?? ''}`.normalize('NFKC').toLocaleLowerCase();
		return (type === 'all' || story.type === type) &&
			(chapter === 'all' || String(story.chapter) === String(chapter)) &&
			terms.every((term) => text.includes(term));
	});
}

/**
 * Resolve IDs through the catalog before constructing any file paths.
 * @type {typeof api.selectScriptStory}
 */
export function selectScriptStory(stories, requestedId) {
	return stories.find((story) => String(story.id) === requestedId) ?? stories[0];
}

/** @type {typeof api.selectScriptStep} */
export function selectScriptStep(story, requestedId) {
	return story.steps.find((step) => String(step.id) === requestedId) ?? story.steps[0];
}
