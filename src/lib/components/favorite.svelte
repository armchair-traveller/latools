<script lang="ts">
	import Star from '@lucide/svelte/icons/star';
	import { library, favorite } from '#lib/library.svelte.ts';
	import type { Tool } from '#lib/tool-navigation.ts';
	let { tool, size = 18 }: { tool: Tool; size?: number } = $props();
	let active = $derived(library.favorites.includes(tool.key));
</script>

<button
	type="button"
	aria-pressed={active}
	aria-label={'Favorite ' + tool.label}
	title={(active ? 'Remove from' : 'Add to') + ' favorites'}
	onclick={() => favorite(tool.key)}
>
	<Star {size} strokeWidth={1.7} fill={active ? 'currentColor' : 'none'} aria-hidden="true" />
</button>

<style>
	button {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		flex: none;
		border-radius: 50%;
		color: var(--dim);
		transition:
			color 0.17s,
			background 0.17s,
			transform 0.2s;
	}
	button:hover {
		background: var(--hover);
		color: var(--warm);
		transform: scale(1.09);
	}
	button:active {
		transform: scale(0.9);
	}
	button[aria-pressed='true'] {
		color: var(--gold);
	}
</style>
