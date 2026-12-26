<script lang="ts">
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import { getActiveTool } from '#lib/tool-navigation.ts';
	import ToolArt from './tool-art.svelte';
	import Favorite from './favorite.svelte';
	let { children }: { children?: Snippet } = $props();
	let tool = $derived(getActiveTool(page.url.pathname));
</script>

{#if tool}
	<header class="tool-title">
		<div class="identity">
			<ToolArt {tool} />
			<h1>{tool.label}</h1>
			<div class="title-star"><Favorite {tool} size={20} /></div>
		</div>
		{@render children?.()}
	</header>
{/if}

<style>
	.tool-title {
		display: flex;
		gap: 12px;
		align-items: center;
		justify-content: space-between;
		min-height: 103px;
		padding-block: 14px;
		flex-wrap: wrap;
	}
	.identity {
		font-size: 59px;
		display: flex;
		align-items: center;
		gap: 15px;
		margin-left: -4px;
	}
	h1 {
		color: var(--ink);
		font: 650 44px/1.05 var(--font-display);
		letter-spacing: -0.042em;
		margin-top: -4px;
	}
	.title-star {
		margin-left: -10px;
	}
	@media (max-height: 850px) and (min-width: 761px), (max-width: 1200px) {
		.tool-title {
			min-height: 83px;
		}
		.identity {
			font-size: 50px;
		}
		h1 {
			font-size: 38px;
		}
	}
	@media (max-width: 760px) {
		.tool-title {
			min-height: 68px;
			padding-block: 12px;
			gap: 10px;
		}
		.identity {
			font-size: 40px;
			gap: 8px;
			margin-left: 0;
		}
		h1 {
			font-size: clamp(24px, 7.3vw, 31px);
			letter-spacing: -0.045em;
			margin-top: -2px;
		}
		.title-star {
			display: none;
		}
	}
</style>
