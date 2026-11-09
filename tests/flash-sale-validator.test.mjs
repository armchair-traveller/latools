import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));

async function validateFixture(t, mutate = () => {}, saleId = 'papayaplay-6529') {
	const root = await mkdtemp(join(tmpdir(), 'latools-flash-validator-'));
	t.after(() => rm(root, { recursive: true, force: true }));
	const dataRoot = join(root, 'static/data/flash-sale');
	const [catalog, sale] = await Promise.all([
		readFile(join(projectRoot, 'static/data/flash-sale/catalog.json'), 'utf8').then(JSON.parse),
		readFile(join(projectRoot, `static/data/flash-sale/sales/${saleId}.json`), 'utf8').then(JSON.parse)
	]);
	mutate(sale);
	const index = {
		schemaVersion: 1,
		currentSaleId: sale.id,
		sales: [{
			id: sale.id,
			title: sale.title,
			startsAt: sale.cycles[0].startsAt,
			endsAt: sale.cycles.at(-1).endsAt,
			reviewedAt: sale.reviewedAt
		}]
	};
	await mkdir(join(dataRoot, 'sales'), { recursive: true });
	await Promise.all([
		writeFile(join(root, 'package.json'), '{"type":"module"}\n'),
		writeFile(join(dataRoot, 'catalog.json'), JSON.stringify(catalog)),
		writeFile(join(dataRoot, 'index.json'), JSON.stringify(index)),
		writeFile(join(dataRoot, `sales/${sale.id}.json`), JSON.stringify(sale)),
		...['scripts/check-flash-sale.mjs', 'src/lib/flash-sale.js'].map(async (path) => {
			await mkdir(dirname(join(root, path)), { recursive: true });
			await copyFile(join(projectRoot, path), join(root, path));
		})
	]);
	const result = spawnSync(process.execPath, ['scripts/check-flash-sale.mjs'], {
		cwd: root,
		encoding: 'utf8'
	});
	assert.ifError(result.error);
	assert.equal(result.signal, null);
	return { status: result.status, output: result.stdout + result.stderr };
}

test('validator permits the two explicitly approved November omissions and reports them', async (t) => {
	const result = await validateFixture(t);
	assert.equal(result.status, 0, result.output);
	assert.match(result.output, /58\/60 offers captured/);
	assert.match(result.output, /2 unresolved offer slots remain excluded/);
});

test('validator still accepts complete historical sales without an omission exception', async (t) => {
	const result = await validateFixture(t, undefined, 'papayaplay-6505');
	assert.equal(result.status, 0, result.output);
	assert.match(result.output, /33\/33 offers captured/);
	assert.doesNotMatch(result.output, /unresolved offer slots remain excluded/);
});

test('validator rejects an additional omitted offer even in an approved cycle', async (t) => {
	const result = await validateFixture(t, (sale) => {
		const cycle = sale.cycles[2];
		const omitted = cycle.offers.shift();
		cycle.unresolvedSlots.push(omitted.slot);
	});
	assert.equal(result.status, 1, result.output);
	assert.match(result.output, /cannot publish with unapproved unresolved slot 1/);
});

test('validator does not transfer an omission approval to another sale', async (t) => {
	const result = await validateFixture(t, (sale) => {
		sale.id = 'papayaplay-6530';
		sale.postId = 6530;
		sale.sourceUrl = sale.sourceUrl.replace('postid=6529', 'postid=6530');
	});
	assert.equal(result.status, 1, result.output);
	assert.match(result.output, /cannot publish with unapproved unresolved slot 10/);
	assert.match(result.output, /cannot publish with unapproved unresolved slot 9/);
});

test('validator rejects uncertain included offers despite approved omissions', async (t) => {
	const result = await validateFixture(t, (sale) => {
		sale.cycles[2].offers[0].capture.status = 'uncertain';
	});
	assert.equal(result.status, 1, result.output);
	assert.match(result.output, /cannot publish an uncertain capture/);
});

test('validator requires every advertised slot to be captured or explicitly unresolved', async (t) => {
	const result = await validateFixture(t, (sale) => {
		sale.cycles[2].offers.shift();
	});
	assert.equal(result.status, 1, result.output);
	assert.match(result.output, /captured plus unresolved slots must equal expectedOfferCount/);
});

test('validator rejects included slots beyond the advertised cycle count', async (t) => {
	const result = await validateFixture(t, (sale) => {
		sale.cycles[0].offers[0].slot = sale.cycles[0].expectedOfferCount + 1;
	});
	assert.equal(result.status, 1, result.output);
	assert.match(result.output, /slot must not exceed expectedOfferCount/);
});

test('validator rejects unresolved slots beyond the advertised cycle count', async (t) => {
	const result = await validateFixture(t, (sale) => {
		sale.cycles[2].unresolvedSlots = [sale.cycles[2].expectedOfferCount + 1];
	});
	assert.equal(result.status, 1, result.output);
	assert.match(result.output, /unresolvedSlots contains a slot beyond expectedOfferCount/);
});

test('validator rejects duplicate unresolved slots rather than counting them twice', async (t) => {
	const result = await validateFixture(t, (sale) => {
		sale.cycles[2].offers.shift();
		sale.cycles[2].unresolvedSlots.push(10);
	});
	assert.equal(result.status, 1, result.output);
	assert.match(result.output, /repeats slot 10/);
});
