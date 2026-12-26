import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { checkGlobalSnapshots } from '../scripts/global-scenarios.mjs';

const read = (path) => JSON.parse(readFileSync(new URL('../static/data/' + path, import.meta.url), 'utf8'));
const guide = read('scenario/en.json');
const archive = read('scenario-script/index.json');
const stories = archive.index.map(({ id }) => read('scenario-script/stories/' + id + '.json'));

test('Global snapshots agree on the build, quest records, portraits, and every story checksum', () => {
	checkGlobalSnapshots({ guide, archive, stories });
	const { storyCount, stepCount, sceneCount, lineCount, choiceCount } = archive.snapshot;
	assert.deepEqual([storyCount, stepCount, sceneCount, lineCount, choiceCount], [143, 863, 1453, 50633, 172]);
	assert.equal(archive.speakers.Ases, 741);
	assert.equal(archive.speakers.아세스, 741);
	assert.deepEqual(stories[0].steps[0].scenes[0].lines[0], {
		id: 901000101, speaker: 'Ases', text: "It looks like you're lost on where to go and what to do."
	});
});

test('scene order follows Global event links, including jumps, nested choices and returns', () => {
	const scenes = stories.flatMap((story) => story.steps.flatMap((step) => step.scenes));
	const jump = scenes.find((scene) => scene.id === 192000301);
	assert.deepEqual(jump.lines.slice(0, 2).map((line) => line.id), [192000301, 192000304]);
	assert.ok(!jump.lines.some((line) => [192000302, 192000303].includes(line.id)));
	const untranslated = [];
	let nested = 0, returns = 0;
	for (const scene of scenes) {
		const seen = new Set();
		assert.equal(scene.lines[0].id, scene.id);
		function visit(lines, depth) {
			for (const line of lines) {
				assert.ok(line.text.trim());
				assert.ok(!seen.has(line.id));
				seen.add(line.id);
				assert.doesNotMatch(line.text, /[가-힣\uFFFD]/);
				if (/[가-힣]/.test(line.speaker)) untranslated.push([line.id, line.speaker]);
				for (const choice of line.choices ?? []) {
					assert.ok(choice.text.trim());
					if (/[가-힣]/.test(choice.text)) untranslated.push([line.id, choice.text]);
					if (depth) nested++;
					if (choice.lines.length) {
						assert.equal(choice.lines[0].id, choice.goto);
						visit(choice.lines, depth + 1);
					} else {
						assert.ok(seen.has(choice.goto));
						returns++;
					}
				}
			}
		}
		visit(scene.lines, 0);
	}
	assert.ok(nested > 0 && returns > 0);
	// The Global client itself uses Korean in just these two speaker labels and one response.
	assert.deepEqual(untranslated, [[222010403, '청년'], [232000807, '헤프링'], [244010508, '4. (꼬르륵….)']]);
});
