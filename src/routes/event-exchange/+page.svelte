<script lang="ts">
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CircleDollarSignIcon from '@lucide/svelte/icons/circle-dollar-sign';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import PackageSearchIcon from '@lucide/svelte/icons/package-search';
	import ToolTitle from '#lib/components/tool-title.svelte';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { remember } from '#lib/library.svelte.ts';
	import SparklesIcon from '@lucide/svelte/icons/sparkles';
	import TrophyIcon from '@lucide/svelte/icons/trophy';
	import { Badge, type BadgeVariant } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import * as Empty from '#lib/components/ui/empty/index.ts';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	let query = $state('');
	let term = $derived(query.trim().toLowerCase());
	let stages = $derived(
		data.stages.map((stage) => ({
			...stage,
			shown: stage.offers.filter((o) => offerTitle(o).toLowerCase().includes(term))
		}))
	);
	let coverage = $derived(data.completeness);
	$effect(() =>
		remember('exchange', { title: coverage.capturedOffers + ' offers', detail: data.event.title })
	);

	// Reward links can also be opened directly, or when this reward is filtered out.
	async function reveal(id: string) {
		query = '';
		await tick();
		const target = document.getElementById(id);
		if (target instanceof HTMLDetailsElement) target.open = true;
	}
	$effect(() => {
		const id = page.url.hash.slice(1);
		if (id) void reveal(id);
	});
	type OfferView = PageData['topOffers'][number];

	const integerFormatter = new Intl.NumberFormat('en-US');
	const compactFormatter = new Intl.NumberFormat('en-US', {
		notation: 'compact',
		maximumFractionDigits: 2
	});
	const dateFormatter = new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric'
	});

	function formatInteger(value: number | null): string {
		return value === null ? 'Pending' : integerFormatter.format(value);
	}

	function formatEly(value: number | null): string {
		return value === null ? 'Not priced' : `${compactFormatter.format(value)} Ely`;
	}

	function formatDate(value: string | null): string | null {
		if (!value) return null;

		const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
		const date = dateOnly
			? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
			: new Date(value);

		return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
	}

	function eventWindow(startsAt: string | null, endsAt: string | null): string {
		const start = formatDate(startsAt);
		const end = formatDate(endsAt);

		if (start && end) return `${start} – ${end}`;
		if (start) return `Starts ${start}`;
		if (end) return `Ends ${end}`;
		return 'Event dates pending';
	}

	function offerTitle(offer: OfferView): string {
		return offer.name ?? 'Item identification pending';
	}

	function offerValue(offer: OfferView, value: number | null): string {
		if (offer.valuation === 'unique') return 'No Ely equivalent';
		if (offer.valuation === 'pending') return 'Pending';
		return formatEly(value);
	}

	function offerStatus(offer: OfferView): string {
		if (!offer.identified) return 'Identification pending';
		if (offer.valuation === 'unique') return 'Unique reward';
		if (offer.valuation === 'pending') return 'Pricing pending';
		return offer.rank === null ? 'Priced' : `#${offer.rank} in stage`;
	}

	function eventStatusLabel(status: PageData['event']['status']): string {
		if (status === 'upcoming') return 'Upcoming event';
		if (status === 'ended') return 'Ended event';
		return 'Current event';
	}

	function offerStatusVariant(offer: OfferView): BadgeVariant {
		if (offer.rank !== null && offer.rank <= 5) return 'default';
		return offer.valuation === 'pending' ? 'outline' : 'secondary';
	}

	function offerNote(offer: OfferView): string {
		if (!offer.captured) return 'This exchange slot has not been captured yet.';
		if (!offer.identified) {
			return 'The offer details were captured, but the item still needs a verified identity.';
		}
		if (offer.pointCost === null)
			return 'The point cost is incomplete, so this offer is not ranked.';
		if (offer.valuation === 'unique') {
			return 'Unique rewards have no comparable Ely price and are excluded from ranks.';
		}
		if (offer.valuation === 'pending') {
			return 'No verified Ely value yet. The offer remains visible but is excluded from the ranking.';
		}
		return offer.rank === null
			? 'Verified pricing is available for this offer.'
			: `Ranked #${offer.rank} in its stage by verified Ely returned per event point.`;
	}
</script>

<svelte:head>
	<title>{data.event.title} Exchange Ranking · LaTale Tools</title>
	<meta
		name="description"
		content="Compare LaTale event exchange rewards across all five stages by verified value per point."
	/>
	<meta property="og:title" content={`${data.event.title} Exchange Ranking`} />
	<meta
		property="og:description"
		content="A transparent, stage-by-stage ranking of the current LaTale event exchange."
	/>
</svelte:head>

{#snippet icon(offer: OfferView)}
	<span class="item-image">
		{#if offer.iconSrc}<img
				src={offer.iconSrc}
				alt=""
				width="34"
				height="34"
			/>{:else}<PackageSearchIcon size={22} aria-hidden="true" />{/if}
	</span>
{/snippet}

<div class="tool-space">
	<ToolTitle>
		<div class="reference">
			<CalendarDaysIcon size={16} />{eventWindow(data.event.startsAt, data.event.endsAt)}
		</div>
	</ToolTitle>
	<header class="event-head sf-panel sf-highlight">
		<div>
			<div class="eyeline">
				{eventStatusLabel(data.event.status)} · {data.event.region ?? 'Region pending'}
			</div>
			<h2>{data.event.title}</h2>
			<p>
				{coverage.pricedOffers} priced · {coverage.uniqueOffers} unique · {coverage.pendingOffers} pending
			</p>
		</div>
		<a href="#method" title="View coverage and method">
			<strong>{coverage.capturedOffers}</strong> / {coverage.expectedSlots} offers captured
			<progress value={coverage.capturePercent} max="100" aria-label="Offer coverage"></progress>
		</a>
		<img src="/art/priring.png" width="87" height="76" alt="" />
	</header>
	<nav aria-label="Exchange sections">
		<a href="#top"><TrophyIcon size={16} />Top five</a>
		{#if data.uniqueOffers.length}<a href="#unique"><SparklesIcon size={16} />Unique</a>{/if}
		{#each stages as stage (stage.number)}
			<a href={'#stage-' + stage.number} onclick={() => (query = '')}>Stage {stage.number}</a>
		{/each}
		<a href="#method">Method</a>
	</nav>
	<section id="top" aria-labelledby="top-five-heading">
		<h2 id="top-five-heading">
			Top five by Ely per point <i class="sheen" aria-hidden="true"></i>
		</h2>
		<p>
			Compare verified bundle values across all {stages.length} stages. Select a reward to see its stage
			and purchase limit.
		</p>
		{#if data.topOffers.length}
			<ol>
				{#each data.topOffers as offer (offer.id)}
					<li>
						<a class="prize sf-panel" href={'#' + offer.id} onclick={() => reveal(offer.id)}>
							<span class="rank">#{offer.rank}</span>
							{@render icon(offer)}
							<span class="name">
								<small>Stage {offer.stageNumber} · Slot {offer.slotNumber}</small><b>
									{offerTitle(offer)}{offer.quantity === null ? '' : ' ×' + offer.quantity}
								</b>
							</span>
							<span class="value">
								<strong>{formatEly(offer.elyPerPoint)} <small>/ EP</small></strong>
								<small>{formatInteger(offer.pointCost)} EP · {formatEly(offer.bundleEly)}</small>
							</span>
						</a>
					</li>
				{/each}
			</ol>
		{:else}
			<Empty.Root>
				<Empty.Header>
					<Empty.Media variant="icon"><CircleDollarSignIcon /></Empty.Media>
					<Empty.Title>Pricing is still being verified</Empty.Title>
					<Empty.Description>
						Captured rewards appear below. Rankings require a confirmed item, price and point cost.
					</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{/if}
	</section>
	{#if data.uniqueOffers.length}
		<section id="unique">
			<h2>Unique rewards <i class="sheen" aria-hidden="true"></i></h2>
			<p>These rewards have no equivalent Ely price. Choose them for their effects or rarity.</p>
			<div class="uniques">
				{#each data.uniqueOffers as offer (offer.id)}
					<a href={'#' + offer.id} onclick={() => reveal(offer.id)}>
						{@render icon(offer)}<span>
							<b>{offerTitle(offer)}{offer.quantity === null ? '' : ' ×' + offer.quantity}</b>
							<small>
								Stage {offer.stageNumber} · Slot {offer.slotNumber} · {formatInteger(
									offer.pointCost
								)} EP · Limit {formatInteger(offer.purchaseLimit)}
							</small>
						</span>
					</a>
				{/each}
			</div>
		</section>
	{/if}
	<div class="catalog-head">
		<h2>All stages <i class="sheen" aria-hidden="true"></i></h2>
		<div>
			<Input
				type="search"
				aria-label="Find an exchange reward"
				placeholder="Find a reward…"
				bind:value={query}
			/>
		</div>
	</div>
	{#if term && !stages.some((s) => s.shown.length)}<p role="status">
			No matches. <Button variant="link" onclick={() => (query = '')}>Clear search</Button>
		</p>{/if}
	{#each stages as stage (stage.number)}
		<section
			class="stage sf-panel"
			id={'stage-' + stage.number}
			hidden={!!term && !stage.shown.length}
		>
			<header>
				<h3>Stage {stage.number}</h3>
				<small>
					{stage.capturedCount}/{stage.expectedSlots} captured · {stage.pricedCount} priced · {stage.uniqueCount}
					unique · {stage.pendingCount} pending
				</small>
			</header>
			{#if stage.shown.length}
				<div class="columns" aria-hidden="true">
					<span>Reward</span><span>Point cost</span><span>Limit</span><span>Unit value</span><span>
						Bundle
					</span><span>Value / EP</span>
				</div>
				{#each stage.shown as offer (offer.id)}
					<details id={offer.id}>
						<summary>
							<span class="reward">
								{@render icon(offer)}<span>
									<b>{offerTitle(offer)}</b>
									<small>
										Stage {stage.number} · Slot {offer.slotNumber} · {offer.quantity === null
											? 'Quantity pending'
											: '×' + offer.quantity} · {offerStatus(offer)}
									</small>
								</span>
							</span>
							<span class="col"><em>Point cost</em>{formatInteger(offer.pointCost)} EP</span>
							<span class="col"><em>Limit</em>{formatInteger(offer.purchaseLimit)}</span>
							<span class="col"><em>Unit</em>{offerValue(offer, offer.unitEly)}</span>
							<span class="col"><em>Bundle</em>{offerValue(offer, offer.bundleEly)}</span>
							<strong><em>Value / EP</em>{offerValue(offer, offer.elyPerPoint)}</strong>
						</summary>
						<div class="more">
							<Badge variant={offerStatusVariant(offer)}>{offerStatus(offer)}</Badge>
							<p>{offerNote(offer)}</p>
						</div>
					</details>
				{/each}
			{:else}<p>No offers have been captured for this stage.</p>{/if}
		</section>
	{/each}
	<section id="method">
		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Coverage</h2></Card.Title><Card.Description>
					{coverage.capturePercent}% of expected slots captured
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<dl>
					{#each [['Captured slots', coverage.capturedOffers + ' / ' + coverage.expectedSlots], ['Identified', coverage.identifiedOffers], ['Priced', coverage.pricedOffers], ['Unique', coverage.uniqueOffers], ['Pending', coverage.pendingOffers]] as pair (pair[0])}
						<div>
							<dt>{pair[0]}</dt>
							<dd>{pair[1]}</dd>
						</div>
					{/each}
				</dl>
				{#each coverage.validationNotes as note (note)}<p>{note}</p>{/each}
			</Card.Content>
		</Card.Root>
		<Card.Root>
			<Card.Header>
				<Card.Title><h2>Ranking method</h2></Card.Title><Card.Description>
					{data.methodSummary}
				</Card.Description>
			</Card.Header>
			<Card.Content>
				{#each data.methodSteps as step (step)}<p>{step}</p>{/each}
			</Card.Content>
			<Card.Footer class="flex-wrap gap-2">
				<small>
					{data.event.updatedAt
						? 'Updated ' + formatDate(data.event.updatedAt)
						: 'Update date pending'} · {data.event.source}
				</small>
				{#if data.event.sourceUrl}<Button
						href={data.event.sourceUrl}
						target="_blank"
						rel="noreferrer"
						variant="outline"
						size="sm"
					>
						Event source<ExternalLinkIcon data-icon="inline-end" />
					</Button>{/if}
			</Card.Footer>
		</Card.Root>
	</section>
</div>

<style>
	.event-head,
	.event-head a,
	nav,
	nav a,
	.uniques a,
	.reward,
	.stage header,
	.catalog-head,
	dl div,
	.more {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.event-head {
		gap: 25px;
		padding: 20px 24px;
	}
	.event-head h2 {
		font: 640 37px/1.1 var(--font-display);
		margin: 6px 0;
	}
	.event-head a {
		display: block;
		margin-left: auto;
		font-size: 14px;
		color: var(--soft);
	}
	.event-head strong {
		font-size: 24px;
		color: var(--ink);
	}
	.eyeline,
	.rank {
		color: var(--warm);
	}
	.event-head img {
		max-height: 89px;
		object-fit: contain;
		transform: rotate(-9deg);
	}
	progress {
		display: block;
		margin-top: 6px;
		width: 100%;
		height: 8px;
		accent-color: var(--ice);
	}
	section,
	details {
		scroll-margin-top: 86px;
	}
	nav {
		position: sticky;
		top: 0;
		z-index: 2;
		gap: 21px;
		border-bottom: 1px solid var(--line);
		background: var(--bg);
		padding: 7px 0;
		flex-wrap: wrap;
	}
	nav a {
		gap: 6px;
		font-size: 15px;
		padding: 11px 4px;
		color: var(--soft);
	}
	nav a:hover,
	.prize:hover b,
	.uniques a:hover b {
		color: var(--lit);
	}
	section,
	.catalog-head {
		margin-top: 25px;
	}
	p,
	small,
	dt {
		color: var(--soft);
		font-size: 14px;
		line-height: 1.52;
	}
	h2 .sheen {
		margin-left: 6px;
	}
	h2 + p,
	#method p {
		margin-top: 6px;
	}
	ol,
	.uniques,
	#method {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 12px;
		margin-top: 16px;
	}
	.prize {
		display: flex;
		position: relative;
		height: 100%;
		padding: 14px;
		flex-direction: column;
		gap: 10px;
		transition:
			transform 0.17s,
			border-color 0.17s;
	}
	li:first-child .prize {
		background: linear-gradient(128deg, var(--tint), var(--ui));
		border-color: color-mix(in srgb, var(--lit) 48%, var(--line));
	}
	.prize:hover,
	.uniques a:hover {
		transform: translateY(-2px);
		border-color: var(--lit);
	}
	.rank {
		position: absolute;
		right: 14px;
		top: 12px;
		font-size: 20px;
		font-weight: 700;
	}
	.item-image {
		display: grid;
		place-items: center;
		flex: none;
		width: 46px;
		aspect-ratio: 1;
		border-radius: 12px;
		background: var(--subtle);
	}
	.item-image img {
		image-rendering: pixelated;
	}
	b,
	small {
		display: block;
	}
	b {
		font-size: 15px;
		line-height: 1.35;
		margin-top: 2px;
		overflow-wrap: anywhere;
	}
	small {
		font-size: 13px;
	}
	.value {
		margin-top: auto;
		border-top: 1px solid var(--control);
		padding-top: 10px;
	}
	.value strong,
	.stage strong {
		color: var(--ice);
	}
	.value strong {
		font-size: 18px;
		letter-spacing: -0.03em;
	}
	.value small:first-child {
		display: inline;
		font-weight: 500;
	}
	.uniques {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 295px), 1fr));
	}
	.uniques a {
		padding: 12px;
		border: 1px solid var(--line);
		background: var(--ui);
		border-radius: 12px;
		transition: 0.18s;
	}
	.stage header,
	.catalog-head,
	dl div {
		justify-content: space-between;
		flex-wrap: wrap;
	}
	.stage {
		margin-top: 14px;
		padding-top: 18px;
		padding-bottom: 7px;
	}
	.stage header {
		margin-bottom: 15px;
	}
	summary,
	.columns {
		display: grid;
		grid-template-columns: minmax(210px, 2.35fr) 1fr 0.5fr 1fr 1fr 1fr;
		align-items: center;
		gap: 15px;
		text-align: right;
		font-size: 14px;
		padding: 13px 0;
		position: relative;
		cursor: pointer;
	}
	summary {
		border-top: 1px solid var(--line);
		padding-right: 21px;
	}
	summary:after {
		content: '›';
		font-size: 20px;
		position: absolute;
		right: 0;
		color: var(--lit);
	}
	details[open] summary:after {
		transform: rotate(90deg);
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.columns {
		cursor: auto;
		background: var(--field);
		padding: 10px 33px 10px 12px;
		border-radius: 9px;
		margin: 0 -12px 3px;
		color: var(--soft);
	}
	.columns span:first-child,
	.reward {
		text-align: left;
	}
	.more {
		padding-bottom: 14px;
	}
	.more p {
		font-size: 13px;
	}
	details:target,
	summary:hover {
		background: var(--hover);
	}
	details:target {
		outline: 1px solid var(--lit);
		outline-offset: 3px;
		border-radius: 9px;
	}
	em {
		display: none;
	}
	#method {
		grid-template-columns: 1fr 1.4fr;
		margin-top: 24px;
		gap: 18px;
	}
	dl div {
		padding: 9px 0;
		border-bottom: 1px solid var(--line);
	}
	@media (max-width: 1250px) {
		ol {
			grid-template-columns: repeat(3, 1fr);
		}
		nav {
			gap: 12px;
		}
	}
	@media (max-width: 930px) {
		.event-head img {
			display: none;
		}
		#method {
			grid-template-columns: 1fr;
		}
		.columns {
			display: none;
		}
		summary {
			display: flex;
			justify-content: space-between;
			gap: 10px;
			flex-wrap: wrap;
		}
		em {
			display: block;
			font-size: 12px;
			font-style: normal;
			color: var(--soft);
			font-weight: 500;
		}
		.reward {
			flex: 1;
		}
		.col {
			display: none;
		}
		details[open] .reward {
			flex-basis: 100%;
		}
		details[open] .col {
			display: block;
			text-align: left;
		}
		nav {
			gap: 6px;
		}
	}
	@media (max-width: 760px) {
		.event-head {
			display: block;
			padding: 14px 16px;
			position: relative;
		}
		.event-head h2 {
			font-size: 28px;
		}
		.event-head a {
			margin-top: 6px;
			font-size: 13px;
		}
		.event-head strong {
			font-size: 15px;
		}
		progress {
			display: none;
		}
		.eyeline {
			font-size: 11px;
		}
		nav {
			display: grid;
			grid-template-columns: repeat(5, 1fr);
			gap: 2px 5px;
		}
		nav a {
			font-size: 13px;
			justify-content: center;
			padding: 8px 0;
			border-radius: 6px;
		}
		nav a:first-child,
		nav a:nth-child(2) {
			grid-column: span 2;
		}
		nav a:last-child {
			grid-area: 1/5;
		}
		.stage header {
			gap: 4px;
		}
		.stage header small {
			font-size: 12px;
		}
		section,
		.catalog-head {
			margin-top: 18px;
			scroll-margin-top: 102px;
		}
		details {
			scroll-margin-top: 142px;
		}
		ol {
			display: flex;
			flex-direction: column;
			gap: 8px;
		}
		.prize {
			display: grid;
			grid-template-columns: auto auto 1fr;
			align-items: center;
			gap: 6px 10px;
			padding: 10px 12px;
		}
		.item-image {
			width: 37px;
		}
		.item-image img {
			width: 30px;
		}
		.rank {
			font-size: 15px;
			position: static;
		}
		.prize .value {
			grid-column: 2/-1;
			display: flex;
			justify-content: space-between;
			gap: 5px;
			flex-wrap: wrap;
			padding-top: 5px;
			align-items: center;
		}
		.value strong {
			font-size: 15px;
		}
		.value small {
			font-size: 12px;
		}
		.more {
			flex-wrap: wrap;
		}
		.catalog-head > div {
			width: 100%;
		}
		summary {
			font-size: 13px;
		}
		summary strong {
			max-width: 36%;
		}
		.reward b {
			font-size: 14px;
		}
	}
</style>
