import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateCouponPrices, parseYield, restoreOverrides } from '../src/routes/dungeon-earnings/prices.js';

test('restores gross per-material overrides as coupon listings exactly once', () => {
	const legacy = {
		'wings-of-icarus-main-material': '2.5m',
		'rikimo-pelke-main-material': '6,000,000',
		'premium-syrup': '10m'
	};
	const migrated = migrateCouponPrices(legacy);
	const expected = {
		'wings-of-icarus-material-coupon': '5,000,000,000',
		'rikimo-pelke-material-coupon': '12,000,000,000',
		'premium-syrup': '10m'
	};
	assert.deepEqual(restoreOverrides(migrated, new Set(Object.keys(expected))), expected);
	assert.deepEqual(migrateCouponPrices(migrated), migrated);
	assert.deepEqual(migrateCouponPrices({ ...legacy, ...expected }), expected);
	assert.deepEqual(migrateCouponPrices({ 'wings-of-icarus-main-material': 'oops' }), {});
});

test('average drop quantities allow zero and fractions, reject incomplete or unsafe drafts', () => {
	for (const value of ['', '5.', '6m', '-1', 'x', 'Infinity', '1e4', '9007199254740992']) {
		assert.equal(parseYield(value), null);
	}
	for (const value of ['0', '78', '127.5', '.5']) assert.equal(parseYield(value), Number(value));
});
