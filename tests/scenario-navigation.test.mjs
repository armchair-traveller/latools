import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { guideLink, scriptLink, titleFor } from '../src/lib/components/scenario-nav.ts';
import { introduction, introductions } from '../src/lib/components/scenario-excerpts.ts';
import { scenarioSelection } from '../src/lib/scenario-guide.js';
import { selectScriptStep, selectScriptStory } from '../src/lib/scenario-script.js';

const load = async (path) => JSON.parse(await readFile(new URL('../static/data/' + path, import.meta.url), 'utf8'));
const { quests } = await load('scenario/index.json');
const { quests: english } = await load('scenario/en.json');
const archive = await load('scenario-script/index.json');

test('shared links preserve existing scenario anchors, script parameters and language', () => {
	assert.equal(guideLink('en', 1101), '/scenario#quest-1101');
	assert.equal(guideLink('ko', 1101, 901000002), '/scenario?lang=ko#step-901000002');
	assert.equal(guideLink('both', 1108, 148005000), '/scenario?lang=both#step-148005000');
	assert.equal(scriptLink('en', 1101), '/scenario-script?story=1101');
	assert.equal(scriptLink('ko', 1101, 901000002), '/scenario-script?story=1101&step=901000002&lang=ko');
	assert.equal(scriptLink('both', 1108, 148005000), '/scenario-script?story=1108&step=148005000');
});

test('guide and script navigation round-trip through all published steps in both languages', async () => {
	for (const quest of quests) {
		const meta = selectScriptStory(archive.index, String(quest.id));
		assert.equal(meta?.id, quest.id);
		assert.equal(meta.stepCount, quest.steps.length);
		for (const language of ['en', 'ko']) {
			const steps = language === 'en' ? english.find((q) => q.id === quest.id).steps : quest.steps;
			const directory = language === 'ko' ? 'ko/stories' : 'stories';
			const story = await load(`scenario-script/${directory}/${quest.id}.json`);
			for (const step of steps) {
				const url = new URL(scriptLink(language, quest.id, step.id), 'https://local.test');
				if (introductions.has(step.id)) {
					assert.ok(introduction(story, step.id, step.startNpc), 'Missing destination dialogue in ' + step.id);
					assert.equal(introduction(story, step.id, ''), undefined);
				}
				const dialogue = selectScriptStep(story, url.searchParams.get('step'));
				assert.equal(dialogue?.id, step.id);
				const { hash } = new URL(guideLink(language, story.id, dialogue.id), url);
				assert.deepEqual(scenarioSelection(hash, quests), { questId: quest.id, stepId: step.id });
			}
		}
	}
});

test('chapter numbering is omitted from picker titles without stripping numbers from names', () => {
	const first = selectScriptStory(archive.index, '1101');
	assert.equal(titleFor(first, 'en'), 'Adventure Begins');
	assert.equal(titleFor(first, 'ko'), '모험의 시작');
	assert.equal(titleFor({ name: 'Chapter 1.2' }, 'both'), 'Chapter 1.2');
});
