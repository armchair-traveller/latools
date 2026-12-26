<script lang="ts">
	import { resolve } from '$app/paths';
	import Backpack from '@lucide/svelte/icons/backpack';
	import Book from '@lucide/svelte/icons/book-open-text';
	import Coins from '@lucide/svelte/icons/coins';
	import Shield from '@lucide/svelte/icons/shield';
	import Swords from '@lucide/svelte/icons/swords';

	const icons = {
		character: Swords,
		equipment: Shield,
		ely: Coins,
		quests: Book,
		progression: Backpack
	};
	import { page } from '$app/state';
	import { categories, tools, toolByKey, getActiveTool } from '#lib/tool-navigation.ts';
	import { library } from '#lib/library.svelte.ts';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import Clock from '@lucide/svelte/icons/clock-3';
	import Settings from '@lucide/svelte/icons/settings';
	import Globe from '@lucide/svelte/icons/globe';
	import Star from '@lucide/svelte/icons/star';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import ToolArt from './tool-art.svelte';
	let { collapse, onclose }: { collapse?: () => void; onclose?: () => void } = $props();
	let active = $derived(getActiveTool(page.url.pathname));
	let filter = $derived(page.url.searchParams.get('view') ?? '');
</script>

<div class="navigation">
	<div class="mast">
		<a class="brand" href={resolve('/')} onclick={onclose} aria-label="LaTale Tools home">
			<span><img src="/art/ch4.png" alt="" /></span>LaTale <em>Tools</em>
		</a>
		{#if collapse}<button
				title="Collapse sidebar (Ctrl B)"
				aria-label="Collapse sidebar"
				onclick={collapse}
			>
				<PanelLeft size={17} />
			</button>{/if}
	</div>
	<nav aria-label="Tool navigation">
		<a
			class="item"
			aria-current={!active && !filter ? 'page' : undefined}
			href={resolve('/')}
			onclick={onclose}
		>
			<LayoutGrid size={19} />Tool Library
		</a>
		{#if library.recent.length}<a
				class="item"
				aria-current={!active && filter === 'recent' ? 'page' : undefined}
				href={resolve('/?view=recent')}
				onclick={onclose}
			>
				<Clock size={19} />Recent
			</a>{/if}
		<h2>Browse</h2>
		{#each categories as category (category.id)}
			{const Icon = $derived(icons[category.id])}
			{const count = $derived(tools.filter((t) => t.category === category.id).length)}
			{#if count}
				<a
					class={['item', { current: active?.category === category.id &&
						!library.favorites.includes(active.key) }]}
					href={resolve(`/?view=${category.id}`)}
					onclick={onclose}
					aria-current={!active && filter === category.id ? 'page' : undefined}
				>
					<Icon size={18} />{category.label}<small>{count}</small>
				</a>
			{/if}
		{/each}
		<h2>
			<a
				href={resolve('/?view=favorites')}
				onclick={onclose}
				aria-current={!active && filter === 'favorites' ? 'page' : undefined}
			>
				Favorites<Pencil size={14} />
			</a>
		</h2>
		{#if !library.favorites.length}<p>
				<Star size={17} fill="currentColor" />Star tools to pin them.
			</p>{/if}
		{#each library.favorites as key (key)}
			{const tool = $derived(toolByKey(key))}
			{#if tool}<a
					href={resolve(tool.href)}
					class="item pinned"
					aria-current={active?.key === tool.key ? 'page' : undefined}
					onclick={onclose}
				>
					<ToolArt {tool} size="28px" />{tool.label}
				</a>{/if}
		{/each}
	</nav>
	<div class="town" aria-hidden="true"><img src="/art/priring.png" alt="" /></div>
	<button
		class="bottom"
		title="Settings and references"
		onclick={() => {
			onclose?.();
			library.dialog = 'settings';
		}}
	>
		<span>
			<b><Globe size={15} />Global LaTale</b><small>
				{library.available ? 'Saved on this device' : 'Session only'}
			</small>
		</span><Settings size={19} /><span class="sr-only">Settings and references</span>
	</button>
</div>

<style>
	.navigation {
		display: flex;
		flex-direction: column;
		height: 100%;
		width: 100%;
		background: linear-gradient(176deg, #1a1d35, #15182d 49%, #171b33);
		color: #f8f8ff;
		border-right: 1px solid #303453;
		--lit: #cbb6ff;
	}
	.mast {
		display: flex;
		align-items: center;
		padding: 27px 5px 29px 22px;
		gap: 7px;
		position: relative;
	}
	.mast button {
		position: absolute;
		right: 6px;
		top: 7px;
		border-radius: 8px;
		padding: 5px;
		color: #b0b4d6;
		opacity: 0;
		transition: opacity 0.15s;
	}
	.mast:hover button,
	.mast button:focus-visible {
		opacity: 1;
	}
	.brand {
		display: flex;
		align-items: center;
		font: 650 30px/1 var(--font-display);
		letter-spacing: -1.3px;
		white-space: nowrap;
	}
	.brand em {
		color: #c6b1ff;
		font-style: normal;
		margin-left: 0.17em;
	}
	.brand span {
		flex: none;
		position: relative;
		margin-right: 8px;
	}
	.brand img {
		width: 42px;
		height: 42px;
		object-fit: contain;
		transform: rotate(-13deg);
		filter: drop-shadow(0 2px 3px #101531);
	}
	.brand span:after {
		content: '✦';
		position: absolute;
		top: 0;
		right: -1px;
		font: 13px sans-serif;
		color: #ffdf85;
	}
	nav {
		padding: 5px 14px;
		overflow: auto;
		scrollbar-width: thin;
		scrollbar-color: #595c80 transparent;
		z-index: 1;
		overscroll-behavior: contain;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 13px;
		min-height: 45px;
		border-radius: 10px;
		color: #c9cfe9;
		font-size: 15px;
		padding: 6px 14px;
		font-weight: 540;
		position: relative;
		margin-bottom: 3px;
		transition:
			background-color 0.15s,
			color 0.15s;
	}
	.item:hover,
	.bottom:hover,
	.mast button:hover {
		background-color: #b6bcff13;
		color: white;
	}
	.item :global(svg) {
		color: #a9b1d4;
		stroke-width: 1.75;
		flex: none;
	}
	.item small {
		font-size: 13px;
		color: #adb4d3;
		margin-left: auto;
	}
	.item[aria-current],
	.item.current {
		background: linear-gradient(95deg, #463978, #332c56);
		box-shadow: inset 0 0 0 1px #56488b;
		color: #f4efff;
		font-weight: 660;
	}
	.item:is([aria-current], .current) :global(svg) {
		color: #d0c1ff;
	}
	.item:is([aria-current], .current):after {
		position: absolute;
		content: '';
		left: 0;
		top: calc(50% - 10px);
		height: 21px;
		width: 3px;
		background: #c5adff;
		box-shadow: 0 0 12px #b18fffaa;
		border-radius: 4px;
	}
	h2 {
		font:
			700 12px/1.4 'DM Sans Variable',
			sans-serif;
		letter-spacing: 0.135em;
		text-transform: uppercase;
		color: #a1aacc;
		padding: 0 14px;
		margin: 28px 0 10px;
	}
	h2 a {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-block: 7px;
		margin-block: -7px;
	}
	h2 a[aria-current],
	h2 a:hover {
		color: white;
	}
	.pinned {
		padding-inline: 10px 4px;
		gap: 12px;
		font-size: 14.5px;
	}
	p {
		display: flex;
		gap: 6px;
		align-items: center;
		padding: 10px 14px;
		color: #b0bad8;
		font-size: 14px;
	}
	p :global(svg) {
		color: #ffda8d;
	}
	.bottom {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex: none;
		height: 82px;
		padding: 0 22px;
		background: #14182b;
		border-top: 1px solid #363a58;
		color: #afb8d9;
		text-align: left;
	}
	.bottom b {
		display: flex;
		align-items: center;
		font-size: 14px;
		color: #e3e7ff;
		gap: 7px;
	}
	.bottom small {
		margin-top: 4px;
		display: block;
		font-size: 14px;
	}
	.town {
		position: relative;
		margin-top: auto;
		height: 157px;
		flex-shrink: 10000;
		overflow: hidden;
	}
	.town:before {
		content: '';
		background:
			linear-gradient(#2824501f, #14183144),
			url(/art/footer_bg.jpg) 20% 100% / auto 164px no-repeat;
		position: absolute;
		inset: 0;
		mask-image: linear-gradient(transparent, #000 92%);
		filter: saturate(1.4);
	}
	.town img {
		position: absolute;
		width: 79px;
		max-height: 80%;
		object-fit: contain;
		right: 22px;
		bottom: 7px;
		transform: rotate(-13deg);
		filter: drop-shadow(0 5px 15px #6445cb6b);
	}
	.town:after {
		content: '✦';
		color: #ffdf98;
		position: absolute;
		bottom: 65px;
		left: 108px;
		font-size: 16px;
		text-shadow:
			99px -42px 0 #ffefba,
			-52px 17px 0 #b1a9ff;
	}
	@media (max-height: 850px) {
		.mast {
			padding-block: 20px 15px;
		}
		h2 {
			margin-top: 17px;
		}
		.item {
			min-height: 39px;
		}
		.town {
			height: 112px;
		}
		.town img {
			width: 62px;
		}
	}
	@media (max-width: 1100px) {
		.mast {
			padding-block: 18px;
		}
		.item {
			min-height: 44px;
		}
		.town {
			max-height: 124px;
		}
	}
	@media (hover: none) {
		.mast button {
			opacity: 1;
		}
	}
</style>
