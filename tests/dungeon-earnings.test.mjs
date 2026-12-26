import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { restoreOverrides, reviewPrices } from '../src/routes/dungeon-earnings/prices.js';
import test from 'node:test';

import {
	D5_MATERIAL_BONUS_RATE,
	MARKET_SELLING_FEE_RATE,
	calculateDungeonEarnings,
	priceDungeonBuffs,
	quoteToMatchAuction,
	validateDungeonBuffSelection
} from '../src/lib/dungeon-earnings.js';
import {
	formatCompactEly,
	formatCompactElyAmount,
	normalizeElyInput,
	parseElyInput
} from '../src/lib/ely.js';

test('a draft price blocks only a relevant run and invalid legacy drafts never reload', () => {
	const wings = 'wings-of-icarus-6-to-7';
	const emeraldia = 'emeraldia-6-to-7';
	const editable = new Set([wings, emeraldia, 'premium-syrup']);
	const saved = restoreOverrides({ [wings]: 'abc', [emeraldia]: '9B', fixed: '3m', 'premium-syrup': '0' }, editable);
	assert.deepEqual(saved, { [emeraldia]: '9b', 'premium-syrup': '0' });

	const inputs = { [wings]: 'abc', ...saved };
	const review = reviewPrices(inputs, new Set([emeraldia]));
	assert.deepEqual(review.invalid, [wings]);
	assert.deepEqual(review.blocking, []);
	assert.equal(review.values[emeraldia], 9_000_000_000);
	assert.deepEqual(reviewPrices(inputs, new Set([wings])).blocking, [wings]);
	const both = reviewPrices({ ...inputs, [emeraldia]: 'oops' }, new Set([emeraldia]), saved);
	assert.deepEqual(both.persist, saved);
	const corrected = reviewPrices({ [emeraldia]: '', [wings]: '10B' }, new Set([wings]), saved);
	assert.deepEqual(corrected.persist, { [wings]: '10b' });
	assert.deepEqual(both.blocking, [emeraldia]);
	assert.deepEqual(both.invalid, [emeraldia, wings]);
});

test('parses and formats compact Ely values', () => {
	assert.equal(parseElyInput('2.5m'), 2_500_000);
	assert.equal(parseElyInput('200M'), 200_000_000);
	assert.equal(parseElyInput('9 b'), 9_000_000_000);
	assert.equal(parseElyInput('2500k'), 2_500_000);
	assert.equal(parseElyInput('2,500,000'), 2_500_000);
	assert.equal(parseElyInput('1.000000001b'), 1_000_000_001);
	assert.equal(parseElyInput('9,007,199,254,740,991'), Number.MAX_SAFE_INTEGER);
	assert.equal(parseElyInput('2,50'), null);
	assert.equal(parseElyInput('1,,000'), null);
	assert.equal(parseElyInput('1.25'), null);
	assert.equal(parseElyInput('-1m'), null);
	assert.equal(parseElyInput('1e6'), null);
	assert.equal(parseElyInput('1mm'), null);
	assert.equal(parseElyInput('10t'), null);
	assert.equal(parseElyInput('9007199.254741b'), null);
	assert.equal(parseElyInput('not Ely'), null);
	assert.equal(formatCompactElyAmount(2_500_000), '2.5m');
	assert.equal(formatCompactEly(613_500_000), '613.5m Ely');
	assert.equal(formatCompactEly(4_440_166_667), '≈4.44b Ely');
	assert.equal(formatCompactEly(null), 'Pending');
	assert.equal(formatCompactEly(Number.NaN), '—');
	assert.equal(normalizeElyInput('1234567'), '1,234,567');
	assert.equal(normalizeElyInput('1.234567m'), '1.234567m');
	assert.equal(parseElyInput(normalizeElyInput('1234567')), 1_234_567);
	assert.equal(parseElyInput(normalizeElyInput('1.234567m')), 1_234_567);
	assert.equal(
		parseElyInput(normalizeElyInput(String(Number.MAX_SAFE_INTEGER))),
		Number.MAX_SAFE_INTEGER
	);
});

const catalog = {
	schemaVersion: 1,
	id: 'fixture',
	updatedAt: '2026-08-07',
	market: {
		id: 'papayaplay-na',
		label: 'Global',
		region: 'NA',
		feeRate: 0.01,
		currency: 'Ely'
	},
	d5MaterialBonusRate: 0.05,
	sources: [],
	rewardItems: [
		{
			id: 'material',
			name: 'Material',
			route: 'market',
			marketConversionCostPerUnitEly: 50,
			icon: '/material.png',
			sourceIds: []
		},
		{ id: 'coupon', name: 'Coupon', route: 'market', icon: '/coupon.png', sourceIds: [] },
		{ id: 'stone', name: 'Stone', route: 'service', icon: '/stone.png', sourceIds: [] },
		{
			id: 'pending-route',
			name: 'Pending route',
			route: 'pending',
			icon: '/pending.png',
			sourceIds: []
		}
	],
	serviceRecipes: [
		{
			id: 'priority-service',
			name: 'Priority service',
			inputs: [
				{ itemId: 'material', quantity: 3 },
				{ itemId: 'stone', quantity: 2 }
			],
			providerElyCostEly: 100,
			customerPriceItemId: 'priority-service-price',
			customerSuppliedSealLocks: 50,
			customerSuppliedEquipment: true,
			sourceIds: [],
			note: 'First strategy.',
			status: 'confirmed'
		},
		{
			id: 'leftover-service',
			name: 'Leftover service',
			inputs: [{ itemId: 'material', quantity: 2 }],
			providerElyCostEly: 50,
			customerPriceItemId: 'leftover-service-price',
			customerSuppliedSealLocks: 40,
			customerSuppliedEquipment: true,
			sourceIds: [],
			note: 'Uses only inventory left by the first strategy.',
			status: 'provisional'
		}
	],
	dungeons: [
		{
			id: 'fixture-dungeon',
			name: 'Fixture Dungeon',
			requirement: { kind: 'ascension', value: 8000, label: 'Ascension 8000' },
			image: '/fixture.png',
			sourceIds: [],
			difficulties: {
				D4: {
					rewards: [
						{
							itemId: 'material',
							yield: { status: 'known', expectedPerClear: 10, note: 'Fixture' },
							d5BonusEligible: false
						},
						{
							itemId: 'coupon',
							yield: { status: 'known', expectedPerClear: 3, note: 'Fixture' },
							d5BonusEligible: false
						},
						{
							itemId: 'stone',
							yield: { status: 'known', expectedPerClear: 4, note: 'Fixture' },
							d5BonusEligible: false
						}
					],
					serviceStrategyIds: ['priority-service', 'leftover-service']
				},
				D5: {
					rewards: [
						{
							itemId: 'material',
							yield: {
								status: 'known',
								expectedPerClear: 127.5,
								note: 'Maintained total already includes the bonus bag.'
							},
							d5BonusEligible: false
						},
						{
							itemId: 'coupon',
							yield: { status: 'known', expectedPerClear: 3, note: 'Fixed D5 reward' },
							d5BonusEligible: false
						},
						{
							itemId: 'stone',
							yield: { status: 'known', expectedPerClear: 21, note: 'Fixed D5 reward' },
							d5BonusEligible: false
						}
					],
					serviceStrategyIds: []
				}
			}
		}
	],
	buffs: [
		{
			id: 'timed-buff',
			name: 'Timed buff',
			description: 'Fixture',
			durationSeconds: 1800,
			consumablesPerActivation: 1,
			priceMode: 'snapshot',
			priceEditable: true,
			priceItemId: 'timed-buff-price',
			essential: false,
			standardPreset: true,
			exclusivityGroup: null,
			icon: '/timed-buff.png',
			sourceIds: []
		},
		{
			id: 'fixed-zero',
			name: 'Fixed zero',
			description: 'Not purchasable.',
			durationSeconds: 3600,
			consumablesPerActivation: 1,
			priceMode: 'fixed-zero',
			priceEditable: false,
			priceItemId: null,
			essential: false,
			standardPreset: false,
			exclusivityGroup: null,
			icon: '/fixed-zero.png',
			sourceIds: []
		},
		{
			id: 'fixed-snapshot',
			name: 'Fixed snapshot',
			description: 'Fixed source price.',
			durationSeconds: 3600,
			consumablesPerActivation: 1,
			priceMode: 'snapshot',
			priceEditable: false,
			priceItemId: 'fixed-snapshot-price',
			essential: false,
			standardPreset: false,
			exclusivityGroup: null,
			icon: '/fixed-snapshot.png',
			sourceIds: []
		},
		{
			id: 'premium-syrup',
			name: 'Premium Syrup',
			description: 'Fixture',
			durationSeconds: 7200,
			consumablesPerActivation: 1,
			priceMode: 'snapshot',
			priceEditable: true,
			priceItemId: 'premium-syrup',
			essential: false,
			standardPreset: false,
			exclusivityGroup: 'syrup',
			icon: '/premium.png',
			sourceIds: []
		},
		{
			id: 'advanced-premium-syrup',
			name: 'Advanced Premium Syrup',
			description: 'Fixture',
			durationSeconds: 3600,
			consumablesPerActivation: 1,
			priceMode: 'snapshot',
			priceEditable: true,
			priceItemId: 'advanced-premium-syrup',
			alternativePrice: { priceItemId: 'premium-syrup', quantity: 2 },
			essential: false,
			standardPreset: true,
			exclusivityGroup: 'syrup',
			icon: '/advanced.png',
			sourceIds: []
		},
		{
			id: 'exclusive-a',
			name: 'Exclusive A',
			description: 'Fixture',
			durationSeconds: 3600,
			consumablesPerActivation: 1,
			priceMode: 'fixed-zero',
			priceEditable: false,
			priceItemId: null,
			essential: false,
			standardPreset: false,
			exclusivityGroup: 'exclusive',
			icon: '/a.png',
			sourceIds: []
		},
		{
			id: 'exclusive-b',
			name: 'Exclusive B',
			description: 'Fixture',
			durationSeconds: 3600,
			consumablesPerActivation: 1,
			priceMode: 'fixed-zero',
			priceEditable: false,
			priceItemId: null,
			essential: false,
			standardPreset: false,
			exclusivityGroup: 'exclusive',
			icon: '/b.png',
			sourceIds: []
		},
		{
			id: 'unpriced-buff',
			name: 'Unpriced buff',
			description: 'Fixture',
			durationSeconds: 3600,
			consumablesPerActivation: 1,
			priceMode: 'snapshot',
			priceEditable: true,
			priceItemId: 'unpriced-buff-price',
			essential: false,
			standardPreset: false,
			exclusivityGroup: null,
			icon: '/unpriced.png',
			sourceIds: []
		}
	]
};

const priced = (itemId, kind, unitEly) => ({
	itemId,
	kind,
	status: 'priced',
	unitEly,
	asOf: '2026-08-07',
	sourceIds: [],
	note: 'Fixture'
});

const pending = (itemId, kind) => ({
	itemId,
	kind,
	status: 'pending',
	unitEly: null,
	asOf: null,
	sourceIds: [],
	note: 'Fixture'
});

const snapshot = {
	schemaVersion: 1,
	id: 'fixture-2026-08-07',
	marketId: 'papayaplay-na',
	currency: 'Ely',
	asOf: '2026-08-07',
	reviewedAt: '2026-08-07',
	sources: [],
	prices: [
		priced('material', 'market', 100),
		priced('coupon', 'market', 200),
		priced('priority-service-price', 'service', 1000),
		priced('leftover-service-price', 'service', 500),
		priced('timed-buff-price', 'buff', 600),
		priced('fixed-snapshot-price', 'buff', 1000),
		priced('premium-syrup', 'buff', 150_000_000),
		priced('advanced-premium-syrup', 'buff', 250_000_000),
		pending('unpriced-buff-price', 'buff')
	]
};

const calculate = (overrides = {}) =>
	calculateDungeonEarnings({
		catalog,
		snapshot,
		dungeonId: 'fixture-dungeon',
		difficulty: 'D4',
		clearTimeSeconds: 600,
		selectedBuffIds: ['timed-buff'],
		...overrides
	});

test('exports the locked market fee and compatibility D5 bonus rate', () => {
	assert.equal(MARKET_SELLING_FEE_RATE, 0.01);
	assert.equal(D5_MATERIAL_BONUS_RATE, 0.05);
});

test('allocates prioritized services from one inventory and auctions only leftovers', () => {
	const result = calculate();
	const material = result.rewardRows.find((row) => row.itemId === 'material');
	const [priority, leftover] = result.serviceStrategyRows;

	assert.equal(result.clearsPerHour, 6);
	assert.equal(priority.servicesPerClear, 2);
	assert.equal(priority.inputs[0].availableBeforePerClear, 10);
	assert.equal(priority.inputs[0].consumedPerClear, 6);
	assert.equal(priority.inputs[0].remainingAfterPerClear, 4);
	assert.equal(leftover.servicesPerClear, 2);
	assert.equal(leftover.inputs[0].availableBeforePerClear, 4);
	assert.equal(leftover.inputs[0].remainingAfterPerClear, 0);
	assert.equal(material.allocatedToServicesPerClear, 10);
	assert.equal(material.remainingAfterServicesPerClear, 0);

	assert.equal(result.perClear.marketGrossEly, 1600);
	assert.equal(result.perClear.marketFeeEly, 16);
	assert.equal(result.perClear.marketConversionCostEly, 500);
	assert.equal(result.perClear.marketNetEly, 1084);
	assert.equal(result.perClear.serviceFirstMarketGrossEly, 600);
	assert.equal(result.perClear.serviceFirstMarketFeeEly, 6);
	assert.equal(result.perClear.serviceFirstMarketConversionCostEly, 0);
	assert.equal(result.perClear.serviceFirstMarketNetEly, 594);
	assert.equal(result.perClear.serviceGrossEly, 3000);
	assert.equal(result.perClear.serviceProviderCostEly, 300);
	assert.equal(result.perClear.serviceRawNetEly, 2700);
	assert.equal(result.perClear.totalRewardProceedsEly, 3294);
	assert.equal(result.perHour.buffCostEly, 1200);
	assert.equal(result.perHour.directNetEly, 5304);
	assert.equal(result.perHour.potentialNetEly, 18_564);
	assert.equal(result.estimateState, 'complete');
});

test('customer-supplied locks and equipment are disclosed but not deducted', () => {
	const result = calculate({ selectedBuffIds: [] });
	const priority = result.serviceStrategyRows[0];
	assert.equal(priority.customerSuppliedSealLocks, 50);
	assert.equal(priority.customerSuppliedEquipment, true);
	assert.equal(priority.providerCostPerClearEly, 200);
	assert.equal(priority.netPerClearEly, 1800);
});

test('keeps non-divisor clear rates and all service quantities fractional', () => {
	const changed = structuredClone(catalog);
	changed.dungeons[0].difficulties.D4.rewards.find((reward) => reward.itemId === 'stone').yield.expectedPerClear = 1.5;
	const result = calculate({ catalog: changed, clearTimeSeconds: 17 * 60, selectedBuffIds: [] });
	assert.equal(result.clearsPerHour, 60 / 17);
	assert.equal(result.serviceStrategyRows[0].servicesPerClear, 0.75);
});

test('retains maintained D5 expected yields without applying the bonus a second time', () => {
	const result = calculate({ difficulty: 'D5', selectedBuffIds: [] });
	const material = result.rewardRows.find((row) => row.itemId === 'material');
	const coupon = result.rewardRows.find((row) => row.itemId === 'coupon');
	const stone = result.rewardRows.find((row) => row.itemId === 'stone');

	assert.equal(material.baseExpectedPerClear, 127.5);
	assert.equal(material.bonusRate, 0);
	assert.equal(material.effectiveExpectedPerClear, 127.5);
	assert.equal(coupon.effectiveExpectedPerClear, 3);
	assert.equal(stone.effectiveExpectedPerClear, 21);
});

test('supports the legacy D5 bonus marker without affecting maintained rows', () => {
	const changed = structuredClone(catalog);
	changed.dungeons[0].difficulties.D5.rewards[0].d5BonusEligible = true;
	const result = calculate({ catalog: changed, difficulty: 'D5', selectedBuffIds: [] });
	assert.equal(result.rewardRows[0].effectiveExpectedPerClear, 127.5 * 1.05);
});

test('subtracts the 1% fee and per-unit conversion cost from gross material prices', () => {
	const changedCatalog = structuredClone(catalog);
	changedCatalog.dungeons[0].difficulties.D4.rewards = [
		{
			itemId: 'material',
			yield: { status: 'known', expectedPerClear: 1, note: 'Fixture' },
			d5BonusEligible: false
		}
	];
	changedCatalog.dungeons[0].difficulties.D4.serviceStrategyIds = [];
	changedCatalog.rewardItems[0].marketConversionCostPerUnitEly = 50_000;

	for (const [gross, expectedNet] of [
		[2_500_000, 2_425_000],
		[6_000_000, 5_890_000]
	]) {
		const result = calculate({
			catalog: changedCatalog,
			selectedBuffIds: [],
			priceOverrides: { material: gross }
		});
		assert.equal(result.perClear.marketNetEly, expectedNet);
	}
});

test('charges the auction fee to all three advanced coupons', () => {
	const changedCatalog = structuredClone(catalog);
	changedCatalog.dungeons[0].difficulties.D4.rewards = [
		{
			itemId: 'coupon',
			yield: { status: 'known', expectedPerClear: 3, note: 'Fixture' },
			d5BonusEligible: false
		}
	];
	changedCatalog.dungeons[0].difficulties.D4.serviceStrategyIds = [];
	for (const [unitPrice, expectedNet] of [
		[200_000_000, 594_000_000],
		[255_000_000, 757_350_000],
		[180_000_000, 534_600_000],
		[260_000_000, 772_200_000]
	]) {
		const result = calculate({
			catalog: changedCatalog,
			selectedBuffIds: [],
			priceOverrides: { coupon: unitPrice }
		});
		assert.equal(result.perClear.marketNetEly, expectedNet);
	}
});

test('calculates syrup duration cost and chooses the cheaper Advanced Premium source', () => {
	const premium = calculate({ selectedBuffIds: ['premium-syrup'] });
	assert.equal(premium.buffRows[0].costPerHourEly, 75_000_000);

	const advanced = calculate({ selectedBuffIds: ['advanced-premium-syrup'] });
	assert.equal(advanced.buffRows[0].unitPriceEly, 250_000_000);
	assert.equal(advanced.buffRows[0].alternativeCostEly, 300_000_000);
	assert.equal(advanced.buffRows[0].chosenPricePath, 'direct');
	assert.equal(advanced.perHour.buffCostEly, 250_000_000);

	const converted = calculate({
		selectedBuffIds: ['advanced-premium-syrup'],
		priceOverrides: { 'premium-syrup': 100_000_000 }
	});
	assert.equal(converted.buffRows[0].unitPriceEly, 200_000_000);
	assert.equal(converted.buffRows[0].priceSource, 'derived');
	assert.equal(converted.buffRows[0].chosenPricePath, 'alternative');
	assert.deepEqual(converted.overriddenPriceIds, ['premium-syrup']);

	const directOverride = calculate({
		selectedBuffIds: ['advanced-premium-syrup'],
		priceOverrides: {
			'advanced-premium-syrup': 190_000_000,
			'premium-syrup': 100_000_000
		}
	});
	assert.equal(directOverride.buffRows[0].unitPriceEly, 190_000_000);
	assert.deepEqual(directOverride.overriddenPriceIds, ['advanced-premium-syrup']);
});

test('setup previews match the engine for every buff, including exclusive and unpriced options', () => {
	const prices = new Map(snapshot.prices.map((price) => [price.itemId, price]));
	const priceOverrides = { 'premium-syrup': 25, 'fixed-snapshot-price': 10 };
	const preview = priceDungeonBuffs(catalog.buffs, prices, priceOverrides);
	for (const row of preview.buffRows) {
		const actual = calculate({ selectedBuffIds: [row.buffId], priceOverrides });
		assert.deepEqual(row, actual.buffRows[0]);
	}
	assert.deepEqual(preview.missingBuffPriceIds, ['unpriced-buff-price']);
	assert.deepEqual([...preview.buffOverrideIds], ['premium-syrup']);
});

test('uses fixed-zero and fixed snapshot prices without accepting overrides', () => {
	const result = calculate({
		selectedBuffIds: ['fixed-zero', 'fixed-snapshot'],
		priceOverrides: { 'fixed-snapshot-price': 999_999 }
	});
	assert.equal(result.buffRows[0].unitPriceEly, 0);
	assert.equal(result.buffRows[0].priceSource, 'fixed');
	assert.equal(result.buffRows[1].unitPriceEly, 1000);
	assert.equal(result.buffRows[1].priceSource, 'snapshot');
	assert.deepEqual(result.overriddenPriceIds, []);
});

test('always includes and deduplicates the essential buff baseline', () => {
	const changed = structuredClone(catalog);
	const essential = changed.buffs.find((buff) => buff.id === 'fixed-snapshot');
	essential.essential = true;
	essential.standardPreset = true;

	const essentialsOnly = calculate({ catalog: changed, selectedBuffIds: [] });
	assert.deepEqual(
		essentialsOnly.buffRows.map((row) => row.buffId),
		['fixed-snapshot']
	);
	assert.equal(essentialsOnly.perHour.buffCostEly, 1000);

	const withOptional = calculate({
		catalog: changed,
		selectedBuffIds: ['timed-buff', 'fixed-snapshot', 'fixed-snapshot']
	});
	assert.deepEqual(
		withOptional.buffRows.map((row) => row.buffId),
		['timed-buff', 'fixed-snapshot']
	);
	assert.equal(withOptional.perHour.buffCostEly, 2200);
});

test('deduplicates buffs and rejects unknown or mutually exclusive selections', () => {
	const duplicate = calculate({ selectedBuffIds: ['timed-buff', 'timed-buff'] });
	assert.equal(duplicate.buffRows.length, 1);
	assert.equal(duplicate.perHour.buffCostEly, 1200);
	assert.deepEqual(
		validateDungeonBuffSelection(catalog, ['exclusive-a']).map((buff) => buff.id),
		['exclusive-a']
	);
	assert.throws(
		() => calculate({ selectedBuffIds: ['exclusive-a', 'exclusive-b'] }),
		/Conflicting buffs in exclusivity group exclusive/
	);
	assert.throws(() => calculate({ selectedBuffIds: ['unknown'] }), /Unknown dungeon-earnings buff/);
});

test('blocks net estimates for an unpriced selected buff until an override is supplied', () => {
	const blocked = calculate({ selectedBuffIds: ['unpriced-buff'] });
	assert.equal(blocked.estimateState, 'blocked');
	assert.equal(blocked.perHour.buffCostEly, null);
	assert.equal(blocked.perHour.directNetEly, null);
	assert.equal(blocked.perHour.potentialNetEly, null);
	assert.deepEqual(blocked.missingBuffPriceIds, ['unpriced-buff-price']);

	const resolved = calculate({
		selectedBuffIds: ['unpriced-buff'],
		priceOverrides: { 'unpriced-buff-price': 500 }
	});
	assert.equal(resolved.estimateState, 'complete');
	assert.equal(resolved.perHour.buffCostEly, 500);
	assert.deepEqual(resolved.overriddenPriceIds, ['unpriced-buff-price']);
});

test('reports missing market and service prices without treating either as zero-valued income', () => {
	const changed = structuredClone(snapshot);
	for (const itemId of ['material', 'priority-service-price']) {
		const entry = changed.prices.find((price) => price.itemId === itemId);
		entry.status = 'pending';
		entry.unitEly = null;
		entry.asOf = null;
	}
	const result = calculate({ snapshot: changed, selectedBuffIds: [] });
	assert.equal(result.estimateState, 'lower-bound');
	assert.deepEqual(result.missingIncomePriceIds, ['priority-service-price', 'material']);
	assert.equal(result.rewardRows.find((row) => row.itemId === 'material').grossPerClearEly, null);
	assert.equal(result.serviceStrategyRows[0].grossPerClearEly, null);
	assert.equal(result.perClear.serviceFirstMarketNetEly, 594);
	assert.equal(result.perClear.serviceRawNetEly, 900);
});

test('propagates pending yields through prioritized allocation', () => {
	const changed = structuredClone(catalog);
	const material = changed.dungeons[0].difficulties.D4.rewards.find(
		(reward) => reward.itemId === 'material'
	);
	material.yield = { status: 'pending', expectedPerClear: null, note: 'Unknown average' };
	const result = calculate({ catalog: changed, selectedBuffIds: [] });
	assert.equal(result.estimateState, 'lower-bound');
	assert.equal(result.serviceStrategyRows[0].servicesPerClear, null);
	assert.equal(result.serviceStrategyRows[1].servicesPerClear, null);
	assert.equal(
		result.rewardRows.find((row) => row.itemId === 'material').remainingAfterServicesPerClear,
		null
	);
	assert.ok(result.missingMechanicIds.includes('yield:fixture-dungeon:D4:material'));
});

test('rejects invalid times, recipes, D4 bonus markers, and unsafe calculations', () => {
	for (const clearTimeSeconds of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
		assert.throws(() => calculate({ clearTimeSeconds }), /clearTimeSeconds/);
	}
	assert.throws(() => calculate({ clearTimeSeconds: Number.MIN_VALUE }), /clearsPerHour/);

	const invalidRecipe = structuredClone(catalog);
	invalidRecipe.serviceRecipes[0].inputs[0].quantity = 0;
	assert.throws(() => calculate({ catalog: invalidRecipe }), /Service input quantity/);

	const invalidBonus = structuredClone(catalog);
	invalidBonus.dungeons[0].difficulties.D4.rewards[0].d5BonusEligible = true;
	assert.throws(() => calculate({ catalog: invalidBonus }), /cannot be applied to D4/);
	assert.throws(
		() => calculate({ snapshot: { ...snapshot, marketId: 'another-market' } }),
		/does not match the catalog market/
	);
	assert.throws(
		() => calculate({ selectedBuffIds: [], priceOverrides: { material: Number.MAX_SAFE_INTEGER } }),
		/Direct market material gross/
	);
});

const readData = async (path) =>
	JSON.parse(await readFile(new URL(`../static${path}`, import.meta.url), 'utf8'));
const currentCatalog = await readData('/data/dungeon-earnings/catalog.json');
const index = await readData('/data/dungeon-earnings/index.json');
const currentEntry = index.snapshots.find((entry) => entry.id === index.currentSnapshotId);
assert.ok(currentEntry);
const currentSnapshot = await readData(currentEntry.path);
const currentPrice = (id) => currentSnapshot.prices.find((price) => price.itemId === id);

const globalRun = (dungeonId, difficulty, overrides = {}) =>
	calculateDungeonEarnings({
		catalog: currentCatalog,
		snapshot: currentSnapshot,
		dungeonId,
		difficulty,
		clearTimeSeconds: 600,
		...overrides
	});

test('checked-in Global buffs cover essentials, optional prices and mutually exclusive choices', () => {
	const currentBuffs = new Map(currentCatalog.buffs.map((buff) => [buff.id, buff]));
	const essentialBuffIds = [
		'flasks',
		'critical-oil',
		'alvis-support-potion',
		'hunter-hp-recovery-kit-30',
		'mysterious-critical-damage-amplifier'
	];

	assert.deepEqual(
		currentCatalog.buffs.filter((buff) => buff.essential).map((buff) => buff.id),
		essentialBuffIds
	);
	assert.ok(
		essentialBuffIds.every((buffId) => {
			const buff = currentBuffs.get(buffId);
			return buff?.standardPreset === true && buff.exclusivityGroup === null;
		})
	);

	assert.equal(
		currentBuffs.get('mysterious-critical-damage-amplifier')?.exclusivityGroup,
		null
	);
	assert.equal(currentBuffs.has('mysterious-critical-chance-amplifier'), false);
	assert.equal(currentBuffs.has('mysterious-damage-amplifier'), false);
	assert.equal(currentBuffs.has('sweet-mutant-special-potion'), false);
	assert.equal(currentBuffs.get('critical-oil')?.priceEditable, true);
	assert.ok(
		[
			'flasks',
			'alvis-support-potion',
			'hunter-hp-recovery-kit-30',
			'mysterious-critical-damage-amplifier'
		].every((buffId) => currentBuffs.get(buffId)?.priceEditable === false)
	);
	assert.match(currentBuffs.get('shining-storm-potion')?.description ?? '', /Critical rate \+100/);
	assert.equal(currentBuffs.get('heroes-set')?.name, "Hero's Set");
	assert.equal(currentBuffs.get('heroes-set')?.exclusivityGroup, 'heroes-attack');
	assert.equal(currentBuffs.get('heroes-set')?.standardPreset, true);
	assert.equal(
		currentBuffs.get('heroes-attack-nostrum-ii')?.name,
		"Hero's Attack Nostrum II"
	);
	assert.equal(currentBuffs.get('heroes-attack-nostrum-ii')?.exclusivityGroup, 'heroes-attack');
	assert.equal(currentBuffs.get('heroes-attack-nostrum-ii')?.standardPreset, false);
	assert.equal(currentPrice('heroes-set').unitEly, 245_000_000);
	assert.equal(currentPrice('heroes-attack-nostrum-ii').unitEly, 95_000_000);
	const withBuffs = (...selectedBuffIds) => globalRun('emeraldia', 'D4', { selectedBuffIds });
	assert.throws(
		() => withBuffs('heroes-set', 'heroes-attack-nostrum-ii'),
		/Conflicting buffs in exclusivity group heroes-attack/
	);
	const essentialsOnly = withBuffs();
	assert.deepEqual(essentialsOnly.buffRows.map((row) => row.buffId), essentialBuffIds);
	assert.equal(essentialsOnly.perHour.buffCostEly, 18_500_000);

	const defaultOptionalBuffIds = ['advanced-premium-syrup', 'heroes-set', 'shining-storm-potion'];
	const defaultBuffs = withBuffs(...defaultOptionalBuffIds);
	assert.deepEqual(
		defaultBuffs.buffRows.slice(0, defaultOptionalBuffIds.length).map((row) => row.buffId),
		defaultOptionalBuffIds
	);
	assert.equal(defaultBuffs.perHour.buffCostEly, 613_500_000);
	const heroesTwoOnly = withBuffs('heroes-attack-nostrum-ii');
	assert.equal(heroesTwoOnly.perHour.buffCostEly, 113_500_000);
	assert.equal(
		heroesTwoOnly.buffRows.find((row) => row.buffId === 'heroes-attack-nostrum-ii')?.costPerHourEly,
		95_000_000
	);
});

test('all Global profiles apply expected yields once and add advanced coupons only on D5', () => {
	const profiles = [
		// Dungeon, D4 and D5 yield of each material, advanced coupon price.
		['emeraldia', 118, 121, 255_000_000],
		['wings-of-icarus', 118, 127.5, 180_000_000],
		['likimo-pelke', 118, 127.5, 260_000_000],
		['amaranth-nova', 65, 78, 300_000_000]
	];
	assert.deepEqual(
		currentCatalog.dungeons.map((dungeon) => dungeon.id),
		profiles.map(([id]) => id)
	);

	for (const [id, d4, d5, couponPrice] of profiles) {
		const normal = globalRun(id, 'D4');
		const advanced = globalRun(id, 'D5');
		const couponId = `${id}-advanced-equipment-coupon`;
		const coupon = advanced.rewardRows.find((row) => row.itemId === couponId);
		const stone = advanced.rewardRows.find((row) => row.itemId.endsWith('ascension-stone'));
		assert.equal(normal.rewardRows.length, 2);
		assert.equal(advanced.rewardRows.length, 4);
		assert.equal(coupon.route, 'market');
		assert.equal(coupon.effectiveExpectedPerClear, 3);
		assert.equal(coupon.unitPriceEly, couponPrice);
		assert.equal(stone.effectiveExpectedPerClear, 21);
		assert.equal(stone.route, 'service');

		for (const [result, expected] of [
			[normal, d4],
			[advanced, d5]
		]) {
			for (const { itemId } of normal.rewardRows) {
				const material = result.rewardRows.find((row) => row.itemId === itemId);
				assert.equal(material.effectiveExpectedPerClear, expected, `${id} ${result.difficulty}`);
			}
			assert.ok(result.rewardRows.every((row) => row.bonusRate === 0));
			assert.equal(result.clearsPerHour, 6);
			assert.ok(Number.isFinite(result.perHour.directNetEly));
			assert.ok(Number.isFinite(result.perHour.potentialNetEly));
		}
	}
});

test('Global service recipes apply the updated ingredient counts, fees, quotes and customer locks', () => {
	const recipes = [
		// Recipe ID, amount of each material, stones, provider Ely, customer locks, customer quote.
		['emeraldia-0-to-6', 3839, 0, 600_000_000, 5, 20_000_000_000],
		['emeraldia-6-to-7', 999, 500, 2_000_000_000, 10, 25_000_000_000],
		['wings-of-icarus-6-to-7', 1300, 500, 2_000_000_000, 50, 20_000_000_000],
		['likimo-pelke-6-to-7', 1300, 500, 2_000_000_000, 50, 30_000_000_000],
		['amaranth-nova-6-to-7', 1700, 999, 2_000_000_000, 50, null]
	];
	assert.equal(currentCatalog.serviceRecipes.length, recipes.length);
	for (const [id, materials, stones, fee, locks, quote] of recipes) {
		const recipe = currentCatalog.serviceRecipes.find((entry) => entry.id === id);
		assert.equal(recipe.providerElyCostEly, fee, id);
		assert.equal(recipe.customerSuppliedSealLocks, locks, id);
		assert.equal(recipe.customerSuppliedEquipment, true, id);
		assert.equal(recipe.customerPriceItemId, id);
		assert.equal(currentPrice(id).unitEly, quote);
		assert.deepEqual(
			recipe.inputs.map((input) => input.quantity),
			stones ? [materials, materials, stones] : [materials, materials],
			id
		);
	}
});

test('Emeraldia prioritizes ascension and preserves auction income while service quotes are pending', () => {
	const unquoted = {
		...currentSnapshot,
		prices: currentSnapshot.prices.map((price) =>
			price.kind === 'service' && price.itemId.startsWith('emeraldia-')
				? pending(price.itemId, price.kind)
				: price
		)
	};
	const normal = globalRun('emeraldia', 'D4', { snapshot: unquoted });
	assert.equal(normal.estimateState, 'lower-bound');
	assert.deepEqual(normal.missingIncomePriceIds, ['emeraldia-0-to-6']);
	assert.equal(normal.serviceStrategyRows[0].servicesPerClear, 118 / 3839);

	const result = globalRun('emeraldia', 'D5', { snapshot: unquoted });
	assert.equal(result.estimateState, 'lower-bound');
	assert.deepEqual(result.missingIncomePriceIds, ['emeraldia-6-to-7', 'emeraldia-0-to-6']);
	assert.ok(result.serviceStrategyRows.every((row) => row.netPerClearEly === null));
	assert.equal(result.perClear.totalRewardProceedsEly, 757_350_000);
	assert.equal(result.perHour.potentialNetEly, result.perHour.directNetEly);

	const scarce = globalRun('emeraldia', 'D5', {
		snapshot: unquoted,
		yieldOverrides: { 'emeraldia-dorothea-red-shoes': 25 }
	});
	assert.equal(scarce.serviceStrategyRows[0].servicesPerClear, 25 / 999);
	assert.equal(scarce.serviceStrategyRows[1].servicesPerClear, 0);
	assert.deepEqual(scarce.missingIncomePriceIds, ['emeraldia-6-to-7']);

	const quoted = globalRun('emeraldia', 'D5', {
		snapshot: unquoted,
		priceOverrides: { 'emeraldia-6-to-7': 25_000_000_000, 'emeraldia-0-to-6': 20_000_000_000 }
	});
	const [ascend, upgrade] = quoted.serviceStrategyRows;
	assert.equal(quoted.estimateState, 'complete');
	assert.equal(ascend.servicesPerClear, 21 / 500);
	assert.equal(ascend.providerCostPerClearEly, 84_000_000);
	const upgrades = (121 - (21 / 500) * 999) / 3839;
	assert.equal(upgrade.servicesPerClear, upgrades);
	assert.equal(upgrade.providerCostPerClearEly, upgrades * 600_000_000);
	const serviceNet = (21 / 500) * 23_000_000_000 + upgrades * 19_400_000_000;
	assert.ok(Math.abs(quoted.perClear.serviceRawNetEly - serviceNet) < 0.001);
	assert.ok(Math.abs(quoted.perClear.totalRewardProceedsEly - (757_350_000 + serviceNet)) < 0.001);
});

test('both materials share one gross coupon quote and one conversion charge per 2,000 units', () => {
	for (const [id, priceId, price] of [
		['wings-of-icarus', 'wings-of-icarus-material-coupon', 5_000_000_000],
		['likimo-pelke', 'rikimo-pelke-material-coupon', 12_000_000_000],
		['amaranth-nova', 'amaranth-nova-material-coupon', 10_000_000_000]
	]) {
		assert.equal(currentPrice(priceId).unitEly, price);
		const listed = globalRun(id, 'D4');
		for (const material of listed.rewardRows) {
			assert.equal(material.priceItemId, priceId);
			assert.equal(material.unitPriceEly, price / 2000);
			assert.equal(material.conversionCostPerUnitEly, 50_000);
		}
		const sale = globalRun(id, 'D4', { priceOverrides: { [priceId]: 8_000_000_000 } });
		assert.deepEqual(sale.overriddenPriceIds, [priceId]);
		assert.ok(sale.rewardRows.every((row) => row.unitPriceEly === 4_000_000));
		const amount = id === 'amaranth-nova' ? 130 : 236;
		assert.equal(sale.perClear.marketNetEly, amount * (4_000_000 - 40_000 - 50_000));
		assert.equal(sale.perClear.serviceFirstMarketNetEly, sale.perClear.marketNetEly);
	}
});

test('Nova values the preliminary 10b material coupon separately from D5 equipment coupons', () => {
	assert.equal(currentPrice('amaranth-nova-material-coupon').provisional, true);
	assert.equal(currentPrice('amaranth-nova-advanced-equipment-coupon').provisional, true);
	const d4 = globalRun('amaranth-nova', 'D4');
	assert.equal(d4.perClear.marketGrossEly, 650_000_000);
	assert.equal(d4.perClear.marketFeeEly, 6_500_000);
	assert.equal(d4.perClear.marketConversionCostEly, 6_500_000);
	assert.equal(d4.perClear.marketNetEly, 637_000_000);
	assert.equal(d4.perHour.directNetEly, 3_803_500_000);

	const d5 = globalRun('amaranth-nova', 'D5');
	assert.deepEqual(d5.missingIncomePriceIds, ['amaranth-nova-6-to-7']);
	assert.equal(d5.perClear.marketGrossEly, 1_680_000_000);
	assert.equal(d5.perClear.marketFeeEly, 16_800_000);
	assert.equal(d5.perClear.marketConversionCostEly, 7_800_000);
	assert.equal(d5.perClear.marketNetEly, 1_655_400_000);
	assert.equal(d5.perHour.directNetEly, 9_913_900_000);
	assert.equal(d5.serviceStrategyRows[0].netPerClearEly, null);
});

test('Kaulini quotes compete with the after-fee value of materials consumed for each upgrade', () => {
	const id = 'amaranth-nova-6-to-7';
	const result = globalRun('amaranth-nova', 'D5');
	const [service] = result.serviceStrategyRows;
	assert.equal(service.servicesPerClear, 21 / 999);
	const match = quoteToMatchAuction(service, result.rewardRows);
	assert.equal(match, 18_660_000_000);
	const quoted = globalRun('amaranth-nova', 'D5', { priceOverrides: { [id]: match } });
	assert.equal(quoted.estimateState, 'complete');
	assert.ok(Math.abs(quoted.perHour.potentialNetEly - quoted.perHour.directNetEly) < 0.001);
	const custom = globalRun('amaranth-nova', 'D5', {
		priceOverrides: { 'amaranth-nova-material-coupon': 8_000_000_000, [id]: match }
	});
	assert.equal(quoteToMatchAuction(custom.serviceStrategyRows[0], custom.rewardRows), 15_294_000_000);
	assert.ok(custom.perHour.potentialNetEly > custom.perHour.directNetEly);
	const bound = globalRun('emeraldia', 'D5');
	assert.equal(quoteToMatchAuction(bound.serviceStrategyRows[0], bound.rewardRows), null);
});

test('observed yields allow zero and fractional materials while preserving other drops and defaults', () => {
	const result = globalRun('amaranth-nova', 'D5', {
		yieldOverrides: { 'nova-stigmata': 70.5, 'nova-ashen-butterfly': 0 }
	});
	assert.deepEqual(
		result.rewardRows.map((row) => row.effectiveExpectedPerClear),
		[70.5, 0, 3, 21]
	);
	assert.equal(result.perClear.marketNetEly, 70.5 * 4_900_000 + 891_000_000);
	assert.equal(globalRun('amaranth-nova', 'D5').rewardRows[0].effectiveExpectedPerClear, 78);
});

test('invalid observations and material lot sizes cannot produce a payout', () => {
	for (const value of [-1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '42']) {
		assert.throws(
			() => globalRun('amaranth-nova', 'D4', { yieldOverrides: { 'nova-stigmata': value } }),
			/Custom yield for nova-stigmata/
		);
	}
	for (const marketLotSize of [0, -1, NaN, Infinity]) {
		const malformed = structuredClone(currentCatalog);
		malformed.rewardItems.find((item) => item.id === 'nova-stigmata').marketLotSize = marketLotSize;
		assert.throws(
			() => globalRun('amaranth-nova', 'D4', { catalog: malformed }),
			/Market lot size for nova-stigmata/
		);
	}
});
