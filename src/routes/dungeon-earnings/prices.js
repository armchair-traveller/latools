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
