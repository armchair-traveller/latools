<script lang="ts">
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { page, navigating } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import AppSidebar from '#lib/components/app-sidebar.svelte';
	import LibraryDialog from '#lib/components/library-dialog.svelte';
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import * as Tooltip from '#lib/components/ui/tooltip/index.ts';
	import {
		SIDEBAR_COOKIE_MAX_AGE,
		SIDEBAR_COOKIE_NAME
	} from '#lib/components/ui/sidebar/constants.ts';
	import { getActiveTool, getCategory } from '#lib/tool-navigation.ts';
	import { library, initializeLibrary, remember, savePreferences } from '#lib/library.svelte.ts';
	import Favorite from '#lib/components/favorite.svelte';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import Menu from '@lucide/svelte/icons/menu';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Search from '@lucide/svelte/icons/search';
	import Star from '@lucide/svelte/icons/star';
	import './layout.css';

	let { children, data } = $props();
	let tool = $derived(getActiveTool(page.url.pathname));
	let category = $derived(getCategory(tool?.category ?? page.url.searchParams.get('view')));
	let sidebarOpen = $derived(data.sidebarOpen);
	let drawer = $state(false);
	let home = $derived(page.url.pathname === '/');
	onMount(initializeLibrary);
	afterNavigate(({ shallow }) => {
		if (shallow) return;
		drawer = false;
		library.dialog = null;
		if (tool && !page.error) remember(tool.key);
	});
	function toggle() {
		if (matchMedia('(max-width:1100px)').matches) {
			drawer = !drawer;
			return;
		}
		sidebarOpen = !sidebarOpen;
		document.cookie =
			SIDEBAR_COOKIE_NAME +
			'=' +
			sidebarOpen +
			'; path=/; max-age=' +
			SIDEBAR_COOKIE_MAX_AGE +
			'; SameSite=Lax';
	}
	function keydown(event: KeyboardEvent) {
		if (!(event.metaKey || event.ctrlKey) || event.altKey || event.defaultPrevented || event.repeat)
			return;
		const key = event.key.toLowerCase();
		if (key !== 'b' && key !== 'k') return;
		event.preventDefault();
		if (key === 'b' && !library.dialog) toggle();
		if (key === 'k') {
			drawer = false;
			library.dialog = library.dialog === 'search' ? null : 'search';
		}
	}
</script>

<svelte:window onkeydown={keydown} />
<svelte:head>
	<link rel="icon" href="/art/ch4.png" />
	<meta name="theme-color" content="#101322" />
</svelte:head>

<Tooltip.Provider delayDuration={220}>
	<a href="#content" class="skip">Skip to content</a>
	<Sheet.Root bind:open={drawer}>
		<Sheet.Content side="left" class="mobile-nav">
			<Sheet.Title class="sr-only">Navigation</Sheet.Title>
			<AppSidebar onclose={() => (drawer = false)} />
		</Sheet.Content>
	</Sheet.Root>
	<div class={['shell', { collapsed: !sidebarOpen }]} data-route={tool?.key ?? 'home'}>
		<aside class="desktop-nav"><AppSidebar collapse={toggle} /></aside>
		<div class="workspace-main">
			<header class="mobilebar">
				<button aria-label="Open navigation" class="round-action" onclick={toggle}>
					<Menu size={21} />
				</button>
				<a class="brand" href={resolve('/')}>
					<img width="31" height="31" alt="" src="/art/ch4.png" />LaTale <em>Tools</em>
				</a>
				{#if tool}<Favorite {tool} size={19} />{:else}<a
						class="round-action"
						href={resolve('/?view=favorites')}
						aria-label="Favorites"
					>
						<Star fill="var(--gold)" color="var(--gold)" size={20} />
					</a>{/if}
				{#if !home || category}<button
						class="round-action"
						aria-label="Search LaTale Tools"
						onclick={() => (library.dialog = 'search')}
					>
						<Search size={20} />
					</button>{/if}
			</header>
			{#if !home || category}
				<header class="topbar">
					<button
						class="round-action"
						aria-label="Toggle navigation"
						title="Toggle navigation (Ctrl B)"
						onclick={toggle}
					>
						<PanelLeft size={18} />
					</button>
					<span class="divider"></span>
					{#if tool && category}<a href={resolve(`/?view=${category.id}`)}>
							{category.label}
						</a><ChevronRight size={15} /><b>{tool.label}</b>
					{:else}<a href={resolve('/')}>Tool Library</a><ChevronRight size={15} /><b>
							{category?.label ?? 'Unavailable'}
						</b>{/if}
					<button class="find" onclick={() => (library.dialog = 'search')}>
						<Search size={18} />Find a tool…<kbd>Ctrl K</kbd>
					</button>
					<button
						class="round-action"
						aria-label={library.light ? 'Use dark theme' : 'Use light theme'}
						onclick={() => {
							library.light = !library.light;
							savePreferences();
						}}
					>
						{#if library.light}<Moon size={20} />{:else}<Sun size={20} />{/if}
					</button>
				</header>
			{:else}<button class="reopen round-action" aria-label="Open navigation" onclick={toggle}>
					<PanelLeft size={19} />
				</button>
			{/if}
			<main id="content" tabindex="-1" class={{ 'tool-body': !home }} aria-busy={!!navigating.to}>
				{@render children()}
			</main>
		</div>
	</div>
	{#if navigating.to}<div class="loading" role="status">
			<span class="sr-only">Opening page…</span>
		</div>{/if}
	<LibraryDialog />
</Tooltip.Provider>

<style>
	.shell {
		--side: 242px;
		padding-left: var(--side);
		min-height: 100svh;
	}
	.shell[data-route='home'] .workspace-main {
		background: var(--bg);
	}
	.workspace-main {
		background: radial-gradient(ellipse 760px 460px at 80% 0%, var(--glow), transparent);
		min-height: 100svh;
	}
	.desktop-nav {
		position: fixed;
		inset: 0 auto 0 0;
		width: var(--side);
		z-index: 10;
	}
	.shell.collapsed {
		--side: 0px;
	}
	.collapsed .desktop-nav {
		display: none;
	}
	.tool-body {
		padding: 0 var(--g) 36px;
		margin: auto;
		max-width: 1640px;
	}
	#content {
		outline: 0;
	}
	.mobilebar,
	.reopen {
		display: none;
	}
	.collapsed .reopen {
		display: grid;
	}
	.reopen {
		position: absolute;
		top: 5px;
		left: 6px;
		color: #c9c4ed;
		z-index: 1;
	}
	.topbar {
		display: flex;
		align-items: center;
		gap: 14px;
		height: var(--app-topbar-height);
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--top) 80%, transparent);
		font-size: 14px;
		color: var(--soft);
		padding: 0 var(--g);
	}
	.topbar a:hover {
		color: var(--lit);
	}
	.topbar b {
		font-weight: 600;
		color: var(--ink);
	}
	.topbar button:first-child,
	.mobilebar button:first-child {
		margin-left: -10px;
	}
	.topbar button:last-child,
	.mobilebar > :last-child {
		margin-right: -10px;
	}
	.divider {
		height: 18px;
		width: 1px;
		background: var(--line);
		margin-right: 4px;
	}
	.find {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 11px;
		border: 1px solid var(--control);
		border-radius: 9px;
		min-width: 266px;
		height: 37px;
		background: var(--ui);
		padding-inline: 13px;
	}
	.find:hover {
		border-color: var(--lit);
	}
	.find kbd {
		margin-left: auto;
	}
	:global([data-slot='sheet-content'].mobile-nav) {
		width: min(308px, 88vw);
		gap: 0;
		color: #fff;
		background: var(--sidebar);
	}
	.skip {
		position: fixed;
		left: 12px;
		top: -100px;
		z-index: 60;
		padding: 10px;
		border-radius: 8px;
		color: var(--ink);
		background: var(--ui);
	}
	.skip:focus {
		top: 10px;
	}
	.loading {
		position: fixed;
		inset: 0 0 auto;
		height: 3px;
		background: var(--lit);
		z-index: 51;
		transform-origin: left;
		animation: travel 2.5s 0.12s ease both;
	}
	@keyframes travel {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(0.94);
		}
	}
	@media (max-width: 1100px) {
		.shell {
			--side: 0px;
		}
		.desktop-nav {
			display: none;
		}
		.reopen {
			display: grid;
		}
	}
	@media (max-width: 760px) {
		.topbar,
		.shell .reopen {
			display: none;
		}
		.mobilebar {
			display: flex;
			height: 56px;
			gap: 3px;
			align-items: center;
			background: var(--top);
			padding: 0 var(--g);
			border-bottom: 1px solid var(--line);
		}
		.brand {
			font: 650 24px/1 var(--font-display);
			margin-right: auto;
			display: flex;
			align-items: center;
			letter-spacing: -0.045em;
		}
		.brand img {
			width: 31px;
			height: 31px;
			object-fit: contain;
			transform: rotate(-13deg);
			margin-right: 6px;
		}
		.brand em {
			color: var(--lit);
			font-style: normal;
			margin-left: 0.17em;
		}
	}
	@media print {
		.desktop-nav,
		.mobilebar,
		.topbar,
		.reopen {
			display: none !important;
		}
		.shell,
		.tool-body {
			padding: 0;
		}
	}
</style>
