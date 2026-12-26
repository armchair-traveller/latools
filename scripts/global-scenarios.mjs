import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { guideSummary } from './sync-scenarios.mjs';
import { archiveSummary } from './sync-scenario-scripts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const data = join(root, 'static/data');
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const korean = read(join(data, 'scenario/index.json'));
const koreanIndex = read(join(data, 'scenario-script/ko/index.json'));

function* dialogue(lines) {
	for (const line of lines) {
		yield line;
		for (const choice of line.choices ?? []) yield* dialogue(choice.lines);
	}
}

function* scenes(story) {
	for (const step of story.steps) yield* step.scenes;
}

export function createGlobalSnapshots({ build, tables, quests, speakers, chapters, stories }) {
	const updated = build.slice(0, 10);
	const provenance = { schemaVersion: 1, sourceLanguage: 'en', build, tables, updated };
	const guide = { updated, source: 'LaTale Global · Quest and item tables', quests };
	const original = new Map(koreanIndex.index.map((s) => [s.id, s]));
	const byId = new Map(quests.map((q) => [q.id, q]));
	const index = stories.map((story) => {
		const { steps, ...meta } = story;
		const { level, ultraLevel } = byId.get(story.id);
		let lineCount = 0;
		for (const scene of scenes(story)) lineCount += [...dialogue(scene.lines)].length;
		const ko = original.get(story.id);
		return { ...meta, level, ultraLevel, stepCount: steps.length, lineCount,
			originalName: ko.name, originalLineCount: ko.lineCount };
	});
	const archive = {
		index, speakers: { ...koreanIndex.speakers, ...speakers }, chapters,
		source: 'LaTale Global · NPCTALK', originalChapters: koreanIndex.chapters, koreanSourceUrl: koreanIndex.sourceUrl
	};
	const localized = stories.map((story) => ({ ...story, updated, source: archive.source }));
	return {
		guide: { ...provenance, ...guide, chapters, koreanSha256: korean.snapshot.sha256, snapshot: guideSummary(guide) },
		archive: { ...provenance, ...archive, koreanSha256: koreanIndex.snapshot.sha256, snapshot: archiveSummary(archive, localized) },
		stories: localized
	};
}

export function checkGlobalSnapshots({ guide, archive, stories }) {
	for (const snapshot of [guide, archive]) {
		assert.equal(snapshot.sourceLanguage, 'en');
		assert.equal(snapshot.updated, snapshot.build.slice(0, 10));
		for (const name of ['STORY_QUEST', 'STORY_QUESTLIST', 'QUEST_1', 'QUEST_INFO_1', 'NPCTALK']) {
			assert.match(snapshot.tables[name], /^[a-f0-9]{64}$/);
		}
	}
	assert.equal(archive.koreanSourceUrl, koreanIndex.sourceUrl);
	assert.equal(guide.build, archive.build);
	assert.deepEqual(guide.tables, archive.tables);
	assert.equal(guide.koreanSha256, korean.snapshot.sha256);
	assert.equal(archive.koreanSha256, koreanIndex.snapshot.sha256);
	const { updated, source, quests } = guide;
	assert.deepEqual(guide.snapshot, guideSummary({ updated, source, quests }));
	assert.deepEqual(archive.snapshot, archiveSummary(archive, stories));
	assert.deepEqual(guide.chapters, archive.chapters);
	assert.deepEqual(archive.originalChapters, koreanIndex.chapters);
	assert.doesNotMatch(JSON.stringify(quests), /[가-힣\uFFFD]/);

	// The guide renders items, dungeons and notes side by side. Reject mispaired rows.
	assert.deepEqual(quests.map((q) => q.id), korean.quests.map((q) => q.id));
	for (const [i, quest] of quests.entries()) {
		const ko = korean.quests[i];
		assert.deepEqual(quest.steps.map((s) => s.id), ko.steps.map((s) => s.id));
		for (const [j, step] of quest.steps.entries()) {
			const original = ko.steps[j];
			assert.ok(step.name.trim() && step.objective.trim(), 'Missing quest text for ' + step.id);
			assert.equal(step.notes.length, original.notes.length);
			for (const [name, count] of Object.entries(step.targets.monsterCounts)) {
				assert.ok(step.targets.monsters.includes(name) && Number.isSafeInteger(count) && count > 0);
			}
			for (const key of ['grantedItems', 'consumedItems', 'rewardItems', 'items', 'dungeons']) {
				const ids = (s) => (s[key] ?? s.targets[key]).map((item) => item.id);
				assert.deepEqual(ids(step), ids(original).filter(Boolean), 'Mismatched ' + key + ' for ' + step.id);
			}
		}
	}
	const portraits = new Set(Object.values(archive.speakers));
	assert.deepEqual(archive.index.map((s) => s.id), koreanIndex.index.map((s) => s.id));
	for (const [i, story] of stories.entries()) {
		const meta = archive.index[i];
		const quest = quests.find((q) => q.id === story.id);
		assert.equal(meta.originalName, koreanIndex.index[i].name);
		assert.equal(meta.originalLineCount, koreanIndex.index[i].lineCount);
		for (const field of ['name', 'chapter', 'order', 'type', 'level', 'ultraLevel']) {
			assert.equal(meta[field], quest[field]);
		}
		assert.equal(story.updated, updated);
		assert.equal(story.source, archive.source);
		for (const scene of scenes(story)) {
			const lines = [...dialogue(scene.lines)];
			const ids = new Set(lines.map((line) => line.id));
			assert.equal(lines[0]?.id, scene.id);
			assert.equal(ids.size, lines.length, 'Repeated line in scene ' + scene.id);
			for (const line of lines) {
				assert.ok(line.text.trim(), 'Empty line ' + line.id);
				if (line.portraitId) portraits.add(line.portraitId);
				for (const choice of line.choices ?? []) {
					assert.ok(choice.text.trim());
					if (choice.lines.length) assert.equal(choice.lines[0].id, choice.goto);
					else assert.ok(ids.has(choice.goto), 'Unresolved branch ' + choice.goto);
				}
			}
		}
		assert.deepEqual(story.steps.map(({ id, name, objective }) => ({ id, name, objective })),
			quest.steps.map(({ id, name, objective }) => ({ id, name, objective })));
	}
	for (const id of portraits) {
		assert.ok(existsSync(join(root, 'static/npc', id + '.png')), 'Missing portrait ' + id);
	}
}

function readGlobalSnapshots(directory) {
	const archive = read(join(directory, 'scenario-script/index.json'));
	return {
		guide: read(join(directory, 'scenario/en.json')), archive,
		stories: archive.index.map(({ id }) => read(join(directory, 'scenario-script/stories', id + '.json')))
	};
}

// Stage every file before replacing either reader. Keep the Korean material and all other tools intact.
function publish(directory, { guide, archive, stories }) {
	const previous = join(directory, 'scenario-script/stories');
	if (existsSync(previous)) {
		assert.ok(readdirSync(previous).every((name) => /^\d+\.json$/.test(name)), 'Unrelated files in ' + previous);
	}
	mkdirSync(directory, { recursive: true });
	const stage = mkdtempSync(join(directory, '.scenarios-'));
	const write = (name, content) => writeFileSync(join(stage, name), JSON.stringify(content) + '\n');
	const installed = [];
	try {
		mkdirSync(join(stage, 'stories'));
		for (const story of stories) write('stories/' + story.id + '.json', story);
		write('index.json', archive);
		write('en.json', guide);
		for (const name of ['stories', 'index.json', 'en.json']) {
			const target = join(directory, name === 'en.json' ? 'scenario' : 'scenario-script', name);
			mkdirSync(dirname(target), { recursive: true });
			const backup = join(stage, 'old-' + name);
			if (existsSync(target)) renameSync(target, backup);
			installed.push({ target, backup });
			renameSync(join(stage, name), target);
		}
	} catch (error) {
		for (const { target, backup } of installed.reverse()) {
			rmSync(target, { recursive: true, force: true });
			if (existsSync(backup)) renameSync(backup, target);
		}
		throw error;
	} finally {
		rmSync(stage, { recursive: true, force: true });
	}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const { values } = parseArgs({ options: {
		check: { type: 'boolean' }, output: { type: 'string' },
		blueprints: { type: 'string' }, 'spf-dir': { type: 'string' }
	} });
	const directory = resolve(values.output ?? data);
	let snapshots;
	if (values.check) {
		snapshots = readGlobalSnapshots(directory);
	} else {
		const args = ['-B', join(root, 'scripts/global_scenarios.py')];
		for (const key of ['blueprints', 'spf-dir']) if (values[key]) args.push('--' + key, values[key]);
		const rows = execFileSync('python3', args, { encoding: 'utf8', maxBuffer: 32 * 1024 ** 2, stdio: ['ignore', 'pipe', 'inherit'] });
		snapshots = createGlobalSnapshots(JSON.parse(rows));
	}
	checkGlobalSnapshots(snapshots);
	if (!values.check) publish(directory, snapshots);
	const { storyCount, stepCount, sceneCount, lineCount, choiceCount } = snapshots.archive.snapshot;
	console.log(`Global ${snapshots.archive.build} · ${storyCount} stories, ${stepCount} steps, ${sceneCount} scenes, ${lineCount} lines, ${choiceCount} choices.`);
}
