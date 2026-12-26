import { browser } from '$app/environment';
import { untrack } from 'svelte';
import { toolByKey, type ToolKey } from './tool-navigation';

type Summary = {
	title: string;
	detail: string;
	unit?: string;
	href?: string;
	image?: string;
	progress?: number;
};
type Activity = { key: ToolKey; summary?: Summary };
type Preferences = {
	favorites: ToolKey[];
	recent: Activity[];
	grid: boolean;
	history: boolean;
	light: boolean;
};
const storageKey = 'latale-library-v1';
export const library = $state<
	Preferences & { ready: boolean; available: boolean; dialog: 'search' | 'settings' | null }
>({
	favorites: [],
	recent: [],
	grid: false,
	history: true,
	light: false,
	ready: false,
	available: true,
	dialog: null
});
function theme() {
	document.documentElement.classList.toggle('dark', !library.light);
	document
		.querySelector('meta[name=theme-color]')
		?.setAttribute('content', library.light ? '#f6f6fc' : '#101322');
}

function load() {
	try {
		const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
		const seen = new Set<string>();
		library.favorites = Array.isArray(data?.favorites)
			? [...new Set<ToolKey>(data.favorites.filter((k: string) => toolByKey(k)))]
			: [];
		library.history = data?.history !== false;
		library.recent = [];
		if (library.history && Array.isArray(data?.recent))
			for (const a of data.recent) {
				const tool = toolByKey(a?.key);
				if (!tool || seen.has(tool.key)) continue;
				seen.add(tool.key);
				const s = a.summary;
				const entry: Activity = { key: tool.key };
				if (typeof s?.title === 'string' && typeof s?.detail === 'string') {
					entry.summary = {
						title: s.title,
						detail: s.detail,
						unit: typeof s.unit === 'string' ? s.unit : undefined,
						progress:
							typeof s.progress === 'number' ? Math.min(100, Math.max(0, s.progress)) : undefined,
						image:
							typeof s.image === 'string' && /^\/npc\/\d+\.png$/.test(s.image)
								? s.image
								: undefined,
						href:
							typeof s.href === 'string' && s.href.split(/[?#]/)[0] === tool.href
								? s.href
								: undefined
					};
				}
				library.recent.push(entry);
			}
		library.light = data?.light === true;
		library.grid = data?.grid === true;
	} catch {
		library.available = false;
	}
	library.ready = true;
	theme();
}
export function initializeLibrary() {
	load();
	function sync(e: StorageEvent) {
		if (e.key === storageKey || !e.key) load();
	}
	window.addEventListener('storage', sync);
	return () => window.removeEventListener('storage', sync);
}
export function savePreferences() {
	const { favorites, recent, light, grid, history } = library;
	theme();
	try {
		localStorage.setItem(storageKey, JSON.stringify({ favorites, recent, light, grid, history }));
		library.available = true;
	} catch {
		library.available = false;
	}
}
export function favorite(key: ToolKey) {
	library.favorites = library.favorites.includes(key)
		? library.favorites.filter((k) => k !== key)
		: [...library.favorites, key];
	savePreferences();
}
// Only called by client navigation and hydrated tool views. Never write an SSR request to shared state.
export function remember(key: ToolKey, summary?: Summary) {
	if (!browser) return;
	untrack(() => {
		if (!library.ready) load();
		if (!library.history) return;
		const previous = library.recent.find((a) => a.key === key);
		const next = { key, summary: summary ?? previous?.summary };
		if (library.recent[0]?.key === key && JSON.stringify(previous) === JSON.stringify(next)) return;
		library.recent = [next, ...library.recent.filter((a) => a.key !== key)];
		savePreferences();
	});
}
