import type { DungeonEarningsPriceSource } from '#lib/types.ts';
import { formatCompactElyAmount } from '#lib/ely.js';

const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function quantity(value: number | null) {
	return value === null ? 'Pending' : numbers.format(value === 0 ? 0 : value);
}

export function amount(value: number | null) {
	return value === null ? 'Pending' : formatCompactElyAmount(value === 0 ? 0 : value).replace('-', '−');
}

export function sourceLabel(source: DungeonEarningsPriceSource) {
	if (source === 'override') return 'Custom';
	if (source === 'snapshot') return 'Snapshot';
	if (source === 'fixed') return 'Fixed';
	if (source === 'derived') return 'Best available';
	return 'Pending';
}

const dates = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC'
});
export function formatDate(value: string) {
	return dates.format(new Date(value));
}
