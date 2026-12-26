// @ts-check
import { normalizeElyInput, parseElyInput } from '../../lib/ely.js';

/**
 * Old saves can contain unfinished edits. Only whole-Ely values for editable
 * fields belong in local storage.
 * @param {Record<string, unknown>} input
 * @param {Set<string>} editable
 */
export function restoreOverrides(input, editable) {
	/** @type {Record<string, string>} */
	const result = {};
	for (const [id, value] of Object.entries(input)) {
		if (editable.has(id) && typeof value === 'string' && parseElyInput(value) !== null) {
			result[id] = normalizeElyInput(value);
		}
	}
	return result;
}

/**
 * Keep every invalid draft reachable from the editor, but only block the
 * estimate for prices involved in this profile and its active buffs.
 * @param {Record<string, string>} inputs
 * @param {Set<string>} active
 * @param {Record<string, string>} [saved] - Last committed values for invalid drafts.
 */
export function reviewPrices(inputs, active, saved = {}) {
	/** @type {Record<string, string>} */
	const persist = {};
	/** @type {Record<string, number>} */
	const values = {};
	const blocking = [];
	const other = [];
	for (const [id, value] of Object.entries(inputs)) {
		if (!value.trim()) continue;
		const parsed = parseElyInput(value);
		if (parsed !== null) {
			values[id] = parsed;
			persist[id] = normalizeElyInput(value);
		} else {
			if (Object.hasOwn(saved, id)) persist[id] = saved[id];
			if (active.has(id)) blocking.push(id);
			else other.push(id);
		}
	}
	return { values, persist, blocking, invalid: [...blocking, ...other] };
}

// August saves used gross Ely per material. The editor now accepts the listing
// price like the auction house. A new key prevents double conversion on reload.
/** @param {Record<string, unknown>} input */
export function migrateCouponPrices(input) {
	const prices = { ...input };
	for (const dungeon of ['wings-of-icarus', 'rikimo-pelke']) {
		const oldKey = dungeon + '-main-material';
		const key = dungeon + '-material-coupon';
		const unit = parseElyInput(prices[oldKey]);
		if (unit !== null && !Object.hasOwn(prices, key) && Number.isSafeInteger(unit * 2000)) {
			prices[key] = String(unit * 2000);
		}
		delete prices[oldKey];
	}
	return prices;
}

/** @param {string} raw */
export function parseYield(raw) {
	const value = Number(raw);
	return /^\d*\.?\d+$/.test(raw.trim()) && Number.isFinite(value) && value <= Number.MAX_SAFE_INTEGER
		? value
		: null;
}
