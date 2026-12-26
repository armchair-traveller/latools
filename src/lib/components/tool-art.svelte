<script lang="ts">
	import type { Tool } from '#lib/tool-navigation.ts';
	let { tool, size = '1em' }: { tool: Tool; size?: string } = $props();
</script>

<span
	class="treasure"
	aria-hidden="true"
	style:width={size}
	style:background-image={tool.art === 9 ? 'url(/art/priring_03.png)' : undefined}
	style:background-size={tool.art === 9 ? 'contain' : undefined}
	style:background-position={tool.art === 9
		? 'center'
		: (tool.art % 3) * 50 + '% ' + Math.floor(tool.art / 3) * 50 + '%'}
></span>

<style>
	.treasure {
		display: inline-block;
		aspect-ratio: 1;
		flex: none;
		background: url('/art/treasures.webp') no-repeat;
		background-size: 300% 300%;
		filter: drop-shadow(0 4px 6px #03051235);
	}
</style>
