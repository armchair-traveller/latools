<script lang="ts">
	import { onDestroy } from 'svelte';
	import Link from '@lucide/svelte/icons/link';
	import Check from '@lucide/svelte/icons/check';

	let { href, label = 'Copy link' }: { href: string; label?: string } = $props();
	let copied = $state('');
	let fallback = $state('');
	let timer: ReturnType<typeof setTimeout>;

	async function copy() {
		const url = new URL(href, window.location.origin).href;
		try {
			await navigator.clipboard.writeText(url);
			copied = href;
			clearTimeout(timer);
			timer = setTimeout(() => {
				copied = '';
			}, 2400);
		} catch {
			fallback = url;
		}
	}
	onDestroy(() => clearTimeout(timer));
</script>

<div class="copy">
	<button type="button" onclick={copy} title={label} aria-label={label}>
		{#if copied === href}<Check size={16} />{:else}<Link size={16} />{/if}
		<span>{copied === href ? 'Copied' : label}</span>
	</button>
	<span class="sr-only" role="status">{copied === href ? 'Link copied' : ''}</span>
	{#if fallback}
		<input
			readonly
			{@attach (input) => input.select()}
			value={fallback}
			aria-label="Copy this link"
			onblur={() => (fallback = '')}
		/>
	{/if}
</div>

<style>
	.copy { position: relative; flex-shrink: 0; color: var(--lit); }
	button { display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; font-size: 14px; font-weight: 550; min-height: 34px; }
	button:hover { text-decoration: underline; }
	input { position: absolute; z-index: 1; right: 0; width: min(230px,60vw); padding: 5px; background: var(--field); border: 1px solid var(--lit); border-radius: 6px; font-size: 14px; }
	@media(max-width:760px) {
		button { width: 34px; margin-right: -8px; }
		button span { display:none; }
	}
</style>
