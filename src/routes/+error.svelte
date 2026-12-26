<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { library } from '#lib/library.svelte.ts';
	import Search from '@lucide/svelte/icons/search';
	let missing = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{missing ? 'Page not found' : 'Unable to open page'} · LaTale Tools</title>
</svelte:head>
<section class="sf-panel sf-highlight">
	<img src="/art/priring.png" alt="" />
	<p class="eyeline">Global LaTale · {page.status}</p>
	<h1>{missing ? 'This page couldn’t be found' : 'This page couldn’t load'}</h1>
	<p>
		{missing
			? 'Check the address or search for a tool, quest or dungeon.'
			: 'Try loading it again or return to the library.'}
	</p>
	<div>
		{#if !missing}<Button onclick={() => location.reload()}>Try again</Button>
		{:else}<Button onclick={() => (library.dialog = 'search')}>
				<Search size={16} />Search tools and guides
			</Button>{/if}
		<Button href="/" variant="outline">Tool Library</Button>
	</div>
</section>

<style>
	section {
		max-width: 670px;
		margin: clamp(40px, 10vh, 130px) auto;
		padding: clamp(22px, 4vw, 54px);
		text-align: center;
	}
	img {
		width: 75px;
		margin: 0 auto 22px;
	}
	h1 {
		font: 640 clamp(30px, 4vw, 43px)/1.1 var(--font-display);
		letter-spacing: -0.035em;
		margin: 10px 0 13px;
	}
	p {
		color: var(--soft);
	}
	div,
	.eyeline {
		display: flex;
		gap: 12px;
		justify-content: center;
		flex-wrap: wrap;
	}
	div {
		margin-top: 24px;
	}
</style>
