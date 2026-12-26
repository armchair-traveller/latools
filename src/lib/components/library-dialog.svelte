<script lang="ts">
	import { catalogAsset } from '#lib/catalog-asset.ts';
	import { resolve } from '$app/paths';
	import { toolSuffix } from '#lib/tool-navigation.ts';
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { library, savePreferences } from '#lib/library.svelte.ts';
	import {
		matchLibrary,
		scopes,
		resolveTool,
		type Scope,
		type DocumentRow,
		type ScriptRow
	} from '#lib/library-search.ts';
	import ToolArt from './tool-art.svelte';
	import X from '@lucide/svelte/icons/x';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import HardDrive from '@lucide/svelte/icons/hard-drive';
	import Search from '@lucide/svelte/icons/search';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Switch } from '#lib/components/ui/switch/index.ts';

	let dialog: HTMLDialogElement;
	let input = $state<HTMLInputElement>()!;
	let list = $state<HTMLDivElement>()!;
	let guideLanguage = $derived(page.url.searchParams.get('lang'));
	let query = $state('');
	let requested = $state('');
	let selected = $state(0);
	let limit = $state(80);
	let scope = $state<Scope>('All results');
	let catalog = $state.raw<DocumentRow[]>([]);
	let scripts = $state.raw<ScriptRow[]>([]);
	let saves = $state.raw<DocumentRow[]>([]);
	let loading = $state(false);
	let failed = $state(false);
	let confirmClear = $state(false);
	const indexes = new Map<string, Promise<unknown>>();
	async function fetchIndex<T>(name: string) {
		if (!indexes.has(name))
			indexes.set(
				name,
				fetch(resolve('/search/[section]', { section: name }))
					.then((response) => {
						if (!response.ok) throw Error('Index unavailable');
						return response.json();
					})
					.catch((error) => {
						indexes.delete(name);
						throw error;
					})
			);
		return (await indexes.get(name)) as T[];
	}
	let korean = $derived(/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(query));
	let groups = $derived.by(() => {
		const rows = matchLibrary(
			query,
			catalog,
			requested === (korean ? 'ko' : 'en') ? scripts : [],
			saves,
			korean,
			guideLanguage
		);
		return (['Tools', 'Quests', 'Dialogue'] as const).map((name) => ({ name, items: rows[name] }));
	});
	let current = $derived(groups.find((g) => g.name === scope));
	let visible = $derived(
		(current ? [current] : groups).map((g) => ({
			...g,
			items: g.items.slice(0, current ? limit : 6)
		}))
	);
	let results = $derived(visible.flatMap((g) => g.items));
	let count = $derived(groups.reduce((n, g) => n + g.items.length, 0));

	function close() {
		library.dialog = null;
	}
	function choose(next: Scope) {
		scope = next;
		selected = 0;
		limit = 80;
		list.scrollTop = 0;
		input.focus();
	}
	async function search(ko: boolean) {
		loading = true;
		failed = false;
		const name = ko ? 'ko' : 'en';
		requested = name;
		try {
			catalog = await fetchIndex<DocumentRow>('catalog');
			const rows = await fetchIndex<ScriptRow>(name);
			if (requested === name) scripts = rows;
		} catch {
			if (requested === name) failed = true;
		} finally {
			if (requested === name) loading = false;
		}
	}
	async function readBuilds() {
		try {
			const { readSaves } = await import('#lib/spec-engine/persistence.ts');
			saves = readSaves().map((save) => ({
				key: 'specification',
				title: save.name,
				detail: 'Spec Analyzer · Saved build',
				href: '/spec-analyzer?build=' + encodeURIComponent(save.id)
			}));
		} catch {
			saves = [];
		}
	}
	$effect(() => {
		const kind = library.dialog;
		if (!kind) {
			dialog.close();
			return;
		}
		confirmClear = false;
		if (kind === 'search') {
			scope = 'All results';
			selected = 0;
			query = '';
			readBuilds();
		}
		tick().then(() => {
			if (library.dialog === kind) {
				dialog.showModal();
				if (kind === 'search') input?.focus();
			}
		});
	});
	$effect(() => {
		if (library.dialog !== 'search' || !query.trim()) return;
		if (requested !== (korean ? 'ko' : 'en')) {
			scripts = [];
			search(korean);
		}
	});
	function handleKey(event: KeyboardEvent) {
		if (!results.length || event.isComposing) return;
		if (event.key === 'Enter') {
			event.preventDefault();
			list.querySelectorAll('a')[selected]?.click();
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			selected =
				(selected + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
			list.querySelectorAll('a')[selected]?.scrollIntoView({ block: 'nearest' });
		}
	}
</script>

<dialog
	bind:this={dialog}
	class={{ lookup: library.dialog === 'search' }}
	aria-label={library.dialog === 'search' ? 'Search LaTale Tools' : 'Settings and references'}
	oncancel={close}
	onpointerdown={(e) => {
		if (e.target === dialog) {
			const r = dialog.getBoundingClientRect();
			if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
				close();
		}
	}}
>
	{#if library.dialog === 'search'}
		<div class="query">
			<Search size={22} />
			<input
				type="text"
				inputmode="search"
				placeholder="Search tools and guides…"
				bind:this={input}
				bind:value={query}
				aria-label="Search tools, builds, quests and dialogue"
				aria-controls="matches"
				role="combobox"
				aria-expanded="true"
				aria-activedescendant={results.length ? 'result-' + selected : undefined}
				onkeydown={handleKey}
				oninput={() => {
					limit = 80;
					selected = 0;
					list.scrollTop = 0;
				}}
			/>
			<button class="close" aria-label="Cancel search (Esc)" onclick={close}>
				<kbd>Esc</kbd><span>Cancel</span>
			</button>
		</div>
		<div class="scope">
			{#each scopes as name, i (name)}
				<button aria-pressed={scope === name} onclick={() => choose(name)}>
					{name} <small>{i ? groups[i - 1].items.length : count}</small>
				</button>
			{/each}
		</div>
		<div class="matches" bind:this={list} id="matches" role="listbox" aria-label="Matches">
			{#each visible as g (g.name)}
				{#if g.items.length}
					<div role="group" aria-label={g.name}>
						<div class="eyeline" aria-hidden="true">
							{g.name}<i class="sheen" aria-hidden="true"></i>
						</div>
						{#each g.items as item (item.href)}
							{const index = $derived(results.indexOf(item))}
							{const tool = $derived(resolveTool(item.key))}
							<a
								href={resolve(tool.href) + toolSuffix(tool, item.href)}
								id={'result-' + index}
								role="option"
								aria-selected={index === selected}
								tabindex="-1"
								onpointermove={() => (selected = index)}
								onclick={close}
							>
								{#if item.image}<img
										width="42"
										height="42"
										src={catalogAsset(item.image)}
										alt=""
									/>{:else}<ToolArt {tool} size="42px" />{/if}
								<span><b>{item.title}</b><small>{item.detail}</small></span>
								{#if index === selected}<kbd>Enter ↵</kbd>{:else}<ChevronRight size={16} />{/if}
							</a>
						{/each}
					</div>
				{/if}
			{/each}
			{#if !results.length}<div
					class="empty-match"
					role="option"
					aria-disabled="true"
					aria-selected="false"
				>
					{query.trim() && loading
						? 'Searching local guides…'
						: query.trim()
							? 'No matches. Try a shorter name or another spelling.'
							: 'Type a quest, NPC, item or line of dialogue.'}
				</div>{/if}
		</div>
		{#if current && current.items.length > limit}
			<button
				class="see"
				onclick={() => {
					selected = limit;
					limit += 80;
					input.focus();
					tick().then(() =>
						list.querySelectorAll('a')[selected]?.scrollIntoView({ block: 'nearest' })
					);
				}}
			>
				Show more {scope.toLowerCase()} ({limit} of {current.items.length})
			</button>
		{/if}
		{#if failed && query.trim()}<p class="retry">
				Some game data couldn’t load. <button class="see" onclick={() => search(korean)}>
					Retry
				</button>
			</p>{/if}
		<div class="sr-only" role="status">{results.length} matches shown</div>
		<footer>
			<kbd>↑</kbd><kbd>↓</kbd> Navigate <kbd>Enter</kbd> Open
			<span><HardDrive size={15} />On this device</span>
		</footer>
	{:else if library.dialog === 'settings'}
		<section class="settings">
			<header>
				<h2>Settings</h2>
				<button class="round-action" aria-label="Close settings" onclick={close}>
					<X size={20} />
				</button>
			</header>
			<div class="setting">
				<label for="light">Light theme</label><Switch
					id="light"
					checked={library.light}
					onCheckedChange={(v) => {
						library.light = v;
						savePreferences();
					}}
				/>
			</div>
			<div class="setting">
				<label for="history">Remember recent tools</label><Switch
					id="history"
					checked={library.history}
					onCheckedChange={(v) => {
						library.history = v;
						if (!v) library.recent = [];
						savePreferences();
					}}
				/>
			</div>
			<p>
				Turning this off clears recent activity. Your builds, favorites and tool settings stay on
				this device.
			</p>
			{#if library.recent.length}
				{#if confirmClear}<div class="setting">
						Clear recent tools?<Button
							size="sm"
							variant="outline"
							onclick={() => (confirmClear = false)}
						>
							Cancel
						</Button><Button
							size="sm"
							onclick={() => {
								library.recent = [];
								savePreferences();
								confirmClear = false;
							}}
						>
							Clear
						</Button>
					</div>
				{:else}<Button variant="outline" size="sm" onclick={() => (confirmClear = true)}>
						Clear recent tools
					</Button>{/if}
			{/if}
			{#if !library.available}<p role="alert">
					Browser storage is unavailable. Changes to the library may only last for this visit.
				</p>{/if}
			<h3>LaTale Tools</h3>
			<p>
				Unofficial tools for Global LaTale. LaTale and its assets belong to Actoz Soft and their
				respective owners.
			</p>
			<a href="https://latale.wiki/progression/scenario" target="_blank" rel="noreferrer">
				Korean fan wiki <ExternalLink size={15} />
			</a>
		</section>
	{/if}
</dialog>

<style>
	dialog {
		width: min(470px, 94vw);
		max-height: 90dvh;
	}
	.lookup {
		display: flex;
		flex-direction: column;
		margin: clamp(20px, 10vh, 140px) auto 0;
		width: min(713px, 94vw);
		max-height: 84dvh;
		background: linear-gradient(175deg, var(--pop), var(--ui) 45%);
		border-color: var(--control);
	}
	.query,
	.scope,
	.matches a,
	footer,
	footer span,
	.eyeline,
	.setting,
	header,
	.settings a {
		display: flex;
		align-items: center;
	}
	.query {
		flex: none;
		gap: 14px;
		font-size: 21px;
		padding: 0 24px;
		height: 76px;
		color: var(--soft);
	}
	input {
		min-width: 0;
		flex: 1;
		color: var(--ink);
		font-size: 20px;
		outline: none;
		caret-color: var(--lit);
	}
	.query:focus-within {
		box-shadow: inset 0 2px var(--lit);
	}
	kbd {
		font:
			600 13px 'DM Sans Variable',
			sans-serif;
		color: var(--soft);
		padding: 3px 7px;
	}
	.close span {
		display: none;
	}
	.scope {
		gap: 28px;
		padding: 0 25px;
		border-bottom: 1px solid var(--line);
		color: var(--soft);
	}
	.scope button {
		padding: 9px 0 12px;
		font-size: 15px;
		border-bottom: 2px solid transparent;
	}
	.scope [aria-pressed='true'] {
		color: var(--lit);
		border-color: currentColor;
		font-weight: 640;
	}
	.scope small {
		font-size: 13px;
		margin-left: 4px;
		color: var(--muted);
	}
	.matches {
		padding: 0 15px 12px;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
	}
	.eyeline {
		gap: 10px;
		padding: 15px 10px 8px;
		font-size: 11px;
	}
	.matches a {
		padding: 10px 11px;
		min-height: 69px;
		border-radius: 11px;
		gap: 16px;
	}
	.matches img {
		border-radius: 10px;
		background: var(--shade);
	}
	.matches a[aria-selected='true'] {
		background: var(--shade);
		box-shadow: inset 0 0 0 1px var(--lit);
	}
	.matches a span {
		min-width: 0;
		flex: 1;
		overflow-wrap: anywhere;
	}
	.matches b {
		font-weight: 640;
		font-size: 17px;
	}
	.matches small {
		display: block;
		margin-top: 2px;
		font-size: 14px;
		color: var(--soft);
	}
	.matches :global(svg),
	img {
		flex: none;
	}
	.empty-match {
		color: var(--soft);
		padding: 21px 11px;
	}
	.retry {
		padding: 12px 25px;
		color: var(--soft);
	}
	.see {
		font-size: 14px;
		color: var(--lit);
		padding: 8px 12px;
	}
	footer {
		background: var(--top);
		padding: 14px 23px;
		font-size: 13px;
		border-top: 1px solid var(--line);
		color: var(--soft);
		gap: 6px;
	}
	footer span {
		margin-left: auto;
		gap: 7px;
	}
	footer kbd:nth-child(3) {
		margin-left: 16px;
	}
	.settings {
		padding: 22px 26px 25px;
	}
	.setting,
	header {
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 16px;
	}
	.setting label {
		flex: 1;
	}
	.settings p {
		font-size: 14px;
		color: var(--soft);
		margin: 8px 0 16px;
		line-height: 1.6;
	}
	h3 {
		border-top: 1px solid var(--line);
		padding-top: 20px;
		margin-top: 20px;
	}
	.settings a {
		gap: 6px;
		color: var(--lit);
		font-size: 15px;
	}
	@media (max-width: 760px) {
		.lookup {
			margin: 0;
			width: 100%;
			max-width: none;
			max-height: 100dvh;
			height: 100dvh;
			border: none;
			border-radius: 0;
		}
		.query {
			height: 64px;
			font-size: 19px;
			padding: 0 16px;
			gap: 10px;
		}
		.query input {
			font-size: 18px;
		}
		.close span {
			display: block;
			font-size: 14px;
			color: var(--lit);
		}
		footer,
		kbd,
		.scope small {
			display: none;
		}
		.scope {
			padding: 0 16px;
			gap: 6px;
			justify-content: space-between;
		}
		.scope button {
			font-size: 14px;
		}
		.matches {
			padding: 0 10px;
		}
		.matches a {
			gap: 12px;
			min-height: 73px;
			padding-inline: 9px;
		}
		.matches b {
			font-size: 15px;
		}
		.matches small {
			font-size: 13px;
		}
	}
</style>
