export const categories = [
	{ id: 'character', label: 'Character' },
	{ id: 'equipment', label: 'Equipment' },
	{ id: 'ely', label: 'Ely & rewards' },
	{ id: 'quests', label: 'Quests & story' },
	{ id: 'progression', label: 'Progression' }
] as const;
export type Category = (typeof categories)[number]['id'];

export const tools = [
	{
		key: 'dungeon',
		label: 'Dungeon Earnings',
		href: '/dungeon-earnings',
		category: 'ely',
		art: 0,
		description: 'Compare net Ely per hour',
		keywords: 'gold farming buffs auction services d4 d5'
	},
	{
		key: 'scenario',
		label: 'Scenario Guide',
		href: '/scenario',
		category: 'quests',
		art: 1,
		description: 'Find quests, routes and rewards',
		keywords: 'walkthrough npc items story'
	},
	{
		key: 'specification',
		label: 'Spec Analyzer',
		href: '/spec-analyzer',
		category: 'character',
		art: 2,
		description: 'Model damage and compare upgrades',
		keywords: 'specification analyzer builds enchants stats skills combat power'
	},
	{
		key: 'runestone',
		label: 'Runestone',
		href: '/runestone',
		category: 'character',
		art: 3,
		description: 'Score and arrange your runes',
		keywords: 'tier runes scan screenshot'
	},
	{
		key: 'enhancement-calculator',
		label: 'Enhancement',
		href: '/enhancement-calculator',
		category: 'equipment',
		art: 5,
		description: 'Plan materials, clears and costs',
		keywords: 'equipment upgrade calculator'
	},
	{
		key: 'equipment-score',
		label: 'Equipment Score',
		href: '/equipment-score',
		category: 'equipment',
		art: 6,
		description: 'Compare weighted gear options',
		keywords: 'weapon armor accessory'
	},
	{
		key: 'inventory-expansion',
		label: 'Inventory Expansion',
		href: '/inventory-expansion',
		category: 'progression',
		art: 4,
		description: 'Track extra inventory slots',
		keywords: 'bags checklist'
	},
	{
		key: 'scenario-script',
		label: 'Scenario Script',
		href: '/scenario-script',
		category: 'quests',
		art: 8,
		description: 'Read the story in English or Korean',
		keywords: 'dialogue archive characters'
	},
	{
		key: 'exchange',
		label: 'Event Exchange',
		href: '/event-exchange',
		category: 'ely',
		art: 7,
		description: 'Rank rewards by Ely per point',
		keywords: 'shop event stages ranking'
	},
	{
		key: 'flash-sale',
		label: 'Flash Sale',
		href: '/flash-sale',
		category: 'ely',
		art: 9,
		description: 'Compare bundles by Ely per LTC',
		keywords: 'ranking packages offers'
	}
] as const satisfies readonly {
	key: string;
	label: string;
	href: string;
	category: Category;
	art: number;
	description: string;
	keywords: string;
}[];
export type Tool = (typeof tools)[number];
export type ToolKey = Tool['key'];
export const toolByKey = (key: string) => tools.find((t) => t.key === key);
export const getActiveTool = (pathname: string) =>
	tools.find((t) => pathname === t.href || pathname.startsWith(t.href + '/'));
export const getCategory = (id?: string | null) => categories.find((c) => c.id === id);

// Keep the route typed for SvelteKit and only restore parameters for the original tool.
export function toolSuffix(tool: Tool, href?: string): string {
	return href && href.split(/[?#]/, 1)[0] === tool.href ? href.slice(tool.href.length) : '';
}
