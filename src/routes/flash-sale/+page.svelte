<script lang="ts">
	import { remember } from '#lib/library.svelte.ts';
	import { page } from '$app/state';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import Clock3Icon from '@lucide/svelte/icons/clock-3';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import GaugeIcon from '@lucide/svelte/icons/gauge';
	import InfoIcon from '@lucide/svelte/icons/info';
	import LayoutGridIcon from '@lucide/svelte/icons/layout-grid';
	import LayoutListIcon from '@lucide/svelte/icons/layout-list';
	import PackageSearchIcon from '@lucide/svelte/icons/package-search';
	import ToolTitle from '#lib/components/tool-title.svelte';
	import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
	import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
	import SparklesIcon from '@lucide/svelte/icons/sparkles';
	import TrophyIcon from '@lucide/svelte/icons/trophy';
	import UserRoundIcon from '@lucide/svelte/icons/user-round';
	import XIcon from '@lucide/svelte/icons/x';
	import {
		calculatePersonalFlashSaleValue,
		evaluateFlashSaleCycle,
		rankPersonalFlashSaleOffers
	} from '#lib/flash-sale.js';
	import { Badge, type BadgeVariant } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import FlashSaleCaveats from '#lib/components/flash-sale-caveats.svelte';
	import FlashSaleOfferGrid from '#lib/components/flash-sale-offer-grid.svelte';
	import * as Alert from '#lib/components/ui/alert/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import * as Empty from '#lib/components/ui/empty/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import * as InputGroup from '#lib/components/ui/input-group/index.ts';
	import { Separator } from '#lib/components/ui/separator/index.ts';
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type ViewMode = 'objective' | 'personal';
	type OfferView = PageData['cycleViews'][number]['offers'][number];
	type ComponentView = OfferView['components'][number];
	type PersonalValue = ReturnType<typeof calculatePersonalFlashSaleValue>;

	const integerFormatter = new Intl.NumberFormat('en-US');
	const compactFormatter = new Intl.NumberFormat('en-US', {
		notation: 'compact',
		maximumFractionDigits: 2
	});
	let dateFormatter = $derived(createDateFormatter(data.meta.timeZone));
	let dateTimeFormatter = $derived(createDateTimeFormatter(data.meta.timeZone));

	let selectedCycleId = $derived<string>(
		data.cycleViews.find((c) => c.id === page.url.searchParams.get('cycle'))?.id ??
			data.currentCycleId
	);
	let viewMode = $state<ViewMode>('objective');
	let layoutMode = $state<'compact' | 'detailed'>('compact');
	let inspectedOfferId = $state<string | null>(null);
	let detailPanel = $state<HTMLDivElement | null>(null);
	let inspectTrigger: HTMLElement | null = null;
	let utilityPercentByOfferId = $state<Record<string, number | undefined>>({});
	let directElyByOfferId = $state<Record<string, number | undefined>>({});

	let selectedCycle = $derived(
		data.cycleViews.find((cycle) => cycle.id === selectedCycleId) ?? data.cycleViews[0]
	);
	$effect(() => {
		if (selectedCycle)
			remember('flash-sale', {
				title: selectedCycle.label.split(' · ')[0],
				detail: data.meta.title,
				href: '/flash-sale?cycle=' + encodeURIComponent(selectedCycle.id)
			});
	});
	let featuredOffer = $derived(
		selectedCycle?.offers.find((offer) => offer.rank === 1) ?? selectedCycle?.offers[0]
	);
	let inspectedOffer = $derived(
		selectedCycle?.offers.find((offer) => offer.id === inspectedOfferId)
	);
	let poster = $derived(selectedCycle?.poster ?? null);
	let posterUrl = $derived(poster?.url ?? null);
	// Only display previews bundled with the current snapshot. External links open on request.
	let localPoster = $derived.by(() => {
		const current = data.calculation.sale;
		if (!posterUrl || current.id !== 'papayaplay-6529') return null;
		const index = current.posterUrls.indexOf(posterUrl);
		return index >= 0 ? '/art/sales/6529/' + (index + 1) + '.webp' : null;
	});
	let posterCycleLabel = $derived(selectedCycle?.label.split(' · ')[0] ?? 'Sale');
	let officialPostUrl = $derived(
		data.sources.find((source) => source.id.startsWith('official-post-'))?.url ?? null
	);
	let failedPosterUrl = $state<string | null>(null);
	let posterPreviewFailed = $derived(posterUrl !== null && failedPosterUrl === posterUrl);
	let rawSelectedCycle = $derived(
		data.calculation.cycles.find((cycle) => cycle.id === selectedCycle?.id) ??
			data.calculation.cycles[0]
	);
	let evaluatedSelectedOffers = $derived.by(() => {
		if (!rawSelectedCycle) return [];
		return evaluateFlashSaleCycle(
			data.calculation.sale,
			data.calculation.catalog,
			rawSelectedCycle.id
		);
	});
	let personalValueById = $derived.by(() => {
		return new Map(
			evaluatedSelectedOffers.map((offer) => [
				offer.id,
				calculatePersonalFlashSaleValue(offer, {
					utilityPercent: utilityPercentByOfferId[offer.id] ?? 100,
					personalValueEly: directElyByOfferId[offer.id]
				})
			])
		);
	});
	let personalRankById = $derived.by(() => {
		const inputs = Object.fromEntries(
			evaluatedSelectedOffers.map((offer) => [
				offer.id,
				{
					utilityPercent: utilityPercentByOfferId[offer.id] ?? 100,
					personalValueEly: directElyByOfferId[offer.id]
				}
			])
		);
		return new Map(
			rankPersonalFlashSaleOffers(evaluatedSelectedOffers, inputs).map((entry) => [
				entry.offer.id,
				entry.rank
			])
		);
	});

	function createDateFormatter(timeZone: string): Intl.DateTimeFormat {
		try {
			return new Intl.DateTimeFormat('en-US', {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
				timeZone
			});
		} catch {
			return new Intl.DateTimeFormat('en-US', {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
				timeZone: 'UTC'
			});
		}
	}

	function createDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
		try {
			return new Intl.DateTimeFormat('en-US', {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
				hour: 'numeric',
				minute: '2-digit',
				timeZone,
				timeZoneName: 'short'
			});
		} catch {
			return new Intl.DateTimeFormat('en-US', {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
				hour: 'numeric',
				minute: '2-digit',
				timeZone: 'UTC',
				timeZoneName: 'short'
			});
		}
	}

	function formatDate(value: string | null): string {
		if (!value) return 'Pending';
		const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value)
			? new Date(`${value}T12:00:00Z`)
			: new Date(value);
		return Number.isNaN(parsed.getTime()) ? value : dateFormatter.format(parsed);
	}

	function formatDateTime(value: string | null): string {
		if (!value) return 'Pending';
		const parsed = new Date(value);
		return Number.isNaN(parsed.getTime()) ? value : dateTimeFormatter.format(parsed);
	}

	function formatEly(value: number | null): string {
		return value === null ? 'Not valued' : `${compactFormatter.format(value)} Ely`;
	}

	function formatRatio(value: number | null): string {
		return value === null ? 'Not ranked' : `${compactFormatter.format(value)} Ely/LTC`;
	}

	function formatLimit(limit: number | null): string {
		if (limit === null) return 'Not stated';
		return integerFormatter.format(limit);
	}

	function saleStatusLabel(status: PageData['meta']['status']): string {
		if (status === 'upcoming') return 'Upcoming sale';
		if (status === 'ended') return 'Past sale';
		return 'Current sale';
	}

	function cycleStatusLabel(status: PageData['cycleViews'][number]['status']): string {
		if (status === 'upcoming') return 'Upcoming';
		if (status === 'ended') return 'Ended';
		return 'Current';
	}

	function valuationLabel(valuation: OfferView['valuation']): string {
		if (valuation === 'exact') return 'Exact';
		if (valuation === 'partial') return 'Partial lower bound';
		if (valuation === 'unique') return 'Unique';
		if (valuation === 'unverified') return 'Unverified';
		return 'Pending';
	}

	function valuationVariant(valuation: OfferView['valuation']): BadgeVariant {
		if (valuation === 'exact') return 'default';
		if (valuation === 'partial') return 'secondary';
		return 'outline';
	}

	function componentValuationLabel(valuation: ComponentView['valuation']): string {
		if (valuation === 'priced') return 'Priced';
		if (valuation === 'estimated') return 'Estimated';
		if (valuation === 'unique') return 'Unique';
		return 'Pending';
	}

	function objectiveBundle(offer: OfferView): string {
		if (offer.valuation === 'exact') return formatEly(offer.bundleEly);
		if (offer.valuation === 'partial') return `≥ ${formatEly(offer.lowerBoundEly)}`;
		if (offer.valuation === 'unique') return 'No Ely equivalent';
		return 'Awaiting valuation';
	}

	function objectiveRatio(offer: OfferView): string {
		if (offer.valuation === 'exact') return formatRatio(offer.elyPerLtc);
		if (offer.valuation === 'partial') return `≥ ${formatRatio(offer.lowerBoundElyPerLtc)}`;
		return 'Not ranked';
	}

	function componentValue(component: ComponentView): string {
		if (component.valuation === 'priced' || component.valuation === 'estimated') {
			return formatEly(component.bundleEly);
		}
		if (component.valuation === 'unique') return 'No Ely equivalent';
		return 'Pending';
	}

	function evidenceAge(component: ComponentView): string {
		if (component.evidenceAgeDays === null) return 'Age unavailable';
		if (component.evidenceAgeDays === 0) return 'Reviewed same day';
		return `${integerFormatter.format(component.evidenceAgeDays)} days old at review`;
	}

	// Only valid numbers feed the model. Leave the field alone while it is being edited.
	let feedback = $state<Record<string, string>>({});
	function updatePersonalInput(offerId: string, event: Event, percent: boolean) {
		const field = event.currentTarget as HTMLInputElement;
		const target = percent ? utilityPercentByOfferId : directElyByOfferId;
		const valid =
			field.validity.valid &&
			(percent
				? field.value !== ''
				: field.value === '' || Number.isSafeInteger(field.valueAsNumber));
		if (valid) {
			feedback[field.id] = '';
			target[offerId] = field.value === '' ? undefined : field.valueAsNumber;
			return;
		}
		const last = target[offerId] ?? (percent ? 100 : '');
		const why = percent ? 'Use 0 to 100%.' : 'Use a nonnegative whole Ely amount.';
		feedback[field.id] =
			why +
			' ' +
			(last === '' ? 'No direct value applied.' : 'Using ' + last + (percent ? '%.' : ' Ely.'));
		if (event.type === 'blur') field.value = String(last);
	}

	function resetPersonalInputs(): void {
		feedback = {};
		utilityPercentByOfferId = {};
		directElyByOfferId = {};
	}

	function personalBundle(value: PersonalValue | undefined): number | null {
		return value?.personalEly ?? null;
	}

	function personalRatio(value: PersonalValue | undefined): number | null {
		return value?.personalElyPerLtc ?? null;
	}

	function inspectOffer(id: string) {
		inspectTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		inspectedOfferId = id;
	}

	let compactOffers = $derived(
		(selectedCycle?.offers ?? []).map((offer) => ({
			id: offer.id,
			name: offer.name,
			rank: offer.rank,
			valuation: offer.valuation,
			statusLabel: valuationLabel(offer.valuation),
			price: `${integerFormatter.format(offer.priceLtc)} LTC`,
			bundle: objectiveBundle(offer),
			efficiency: objectiveRatio(offer),
			stock: formatLimit(offer.purchaseLimit),
			stockScope:
				offer.purchaseLimitScope === 'unknown'
					? 'Scope unknown'
					: offer.purchaseLimitScope === 'account'
						? 'Per account'
						: offer.purchaseLimitScope === 'character'
							? 'Per character'
							: offer.purchaseLimitScope === 'sale'
								? 'Sale-wide'
								: '',
			componentCount: offer.components.length,
			contents: offer.components.map(({ name, quantity }) => ({ name, quantity })),
			personalRank: personalRankById.get(offer.id) ?? null,
			personalBundle: formatEly(personalBundle(personalValueById.get(offer.id))),
			personalEfficiency: formatRatio(personalRatio(personalValueById.get(offer.id)))
		}))
	);
</script>

<svelte:head>
	<title>{data.meta.title} · Flash Sale Ranking · LaTale Tools</title>
	<meta
		name="description"
		content="Compare LaTale flash sale offers by reviewed Ely value per LTC, with exact ranks, partial lower bounds, and transparent evidence."
	/>
	<meta property="og:title" content={`${data.meta.title} · Flash Sale Ranking`} />
	<meta
		property="og:description"
		content="A cycle-by-cycle LaTale flash sale comparison using frozen, reviewed Ely valuations."
	/>
</svelte:head>

{#snippet offerCard(offer: OfferView)}
	<Card.Root
		class="offer-card"
		data-rank={offer.rank ?? 'unranked'}
		data-valuation={offer.valuation}
	>
		<Card.Header class="offer-card__header">
			<div class="offer-card__identity flex min-w-0 items-start gap-3">
				<div
					class="offer-card__icon grid size-11 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
				>
					<PackageSearchIcon class="size-5" aria-hidden="true" />
				</div>
				<div class="flex min-w-0 flex-col gap-2">
					<Card.Title><h3 class="break-words">{offer.name}</h3></Card.Title>
					<div class="offer-card__badges flex flex-wrap items-center gap-2">
						<Card.Description>Offer {offer.slot}</Card.Description>
						{#if offer.rank !== null}
							<Badge>#{offer.rank} exact</Badge>
						{:else}
							<Badge variant={valuationVariant(offer.valuation)}>
								{valuationLabel(offer.valuation)}
							</Badge>
						{/if}
						{#if viewMode === 'personal' && personalRankById.has(offer.id)}
							<Badge variant="secondary">
								Personal #{personalRankById.get(offer.id)}
							</Badge>
						{/if}
					</div>
				</div>
			</div>

			<dl class="offer-card__metrics">
				<div data-metric="price">
					<dt class="text-xs text-muted-foreground">Price</dt>
					<dd class="mt-1 font-medium">{integerFormatter.format(offer.priceLtc)} LTC</dd>
				</div>
				<div data-metric="bundle">
					<dt class="text-xs text-muted-foreground">Objective bundle</dt>
					<dd class="mt-1 font-medium">{objectiveBundle(offer)}</dd>
				</div>
				<div data-metric="efficiency">
					<dt class="text-xs text-muted-foreground">Objective efficiency</dt>
					<dd class="mt-1 font-medium">{objectiveRatio(offer)}</dd>
				</div>
				<div data-metric="limit">
					<dt class="text-xs text-muted-foreground">
						{offer.purchaseLimitScope === 'unknown' ? 'Advertised stock' : 'Limit'}
					</dt>
					<dd class="mt-1 font-medium">
						{formatLimit(offer.purchaseLimit)}
						{#if offer.purchaseLimitScope}
							<span class="mt-1 block text-xs font-normal text-muted-foreground">
								{offer.purchaseLimitScope === 'unknown'
									? 'Scope unknown'
									: offer.purchaseLimitScope === 'account'
										? 'Per account'
										: offer.purchaseLimitScope === 'character'
											? 'Per character'
											: 'Sale-wide'}
							</span>
						{/if}
					</dd>
				</div>
			</dl>
		</Card.Header>

		<Card.Content class="offer-card__content flex flex-col gap-6">
			<div class="offer-card__body">
				<div class="offer-card__bundle">
					<h4 id={`evidence-heading-${offer.id}`} class="text-sm font-medium">
						Bundle contents and evidence
					</h4>
					<ul class="evidence-list mt-3" aria-labelledby={`evidence-heading-${offer.id}`}>
						{#each offer.components as component (component.id)}
							<li class="evidence-item">
								<div class="evidence-item__summary">
									<div class="evidence-item__title">
										<p>{component.name} ×{component.quantity}</p>
										<Badge variant="outline">
											{componentValuationLabel(component.valuation)}
										</Badge>
									</div>
									<dl class="evidence-item__values">
										<div>
											<dt>Unit value</dt>
											<dd>
												{component.valuation === 'priced' || component.valuation === 'estimated'
													? formatEly(component.unitEly)
													: '—'}
											</dd>
										</div>
										<div>
											<dt>Bundle value</dt>
											<dd>{componentValue(component)}</dd>
										</div>
									</dl>
								</div>

								<div class="evidence-item__review">
									<div class="flex flex-wrap gap-1">
										<Badge variant="secondary">{component.confidence}</Badge>
										<Badge variant="outline">{evidenceAge(component)}</Badge>
									</div>
									<p>{component.evidence}</p>
									<p class="evidence-item__source">
										{component.source} · {formatDate(component.priceUpdatedAt)}
									</p>
								</div>
							</li>
						{/each}
					</ul>
				</div>

				<div class="offer-card__guidance">
					<div>
						<h4 class="text-sm font-medium">Best for</h4>
						{#if offer.bestFor.length > 0}
							<ul class="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
								{#each offer.bestFor as item (`${offer.id}-best-${item}`)}
									<li>{item}</li>
								{/each}
							</ul>
						{:else}
							<p class="mt-2 text-sm text-muted-foreground">No specific use case claimed.</p>
						{/if}
					</div>
					<div>
						<h4 class="text-sm font-medium">Skip if</h4>
						{#if offer.skipIf.length > 0}
							<ul class="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
								{#each offer.skipIf as item (`${offer.id}-skip-${item}`)}
									<li>{item}</li>
								{/each}
							</ul>
						{:else}
							<p class="mt-2 text-sm text-muted-foreground">No specific skip condition claimed.</p>
						{/if}
					</div>
				</div>
			</div>

			{#if viewMode === 'personal'}
				<Separator />
				<Card.Root class="personal-offer-card" size="sm">
					<Card.Header>
						<div class="flex items-center gap-2 text-secondary-foreground">
							<UserRoundIcon class="size-4" aria-hidden="true" />
							<p class="text-sm font-medium">Your estimate</p>
						</div>
						<Card.Title><h4>Personal utility for {offer.name}</h4></Card.Title>
						<Card.Description>
							The percentage scales its known objective value. A direct total overrides that
							estimate.
						</Card.Description>
					</Card.Header>
					<Card.Content>
						<Field.Group class="grid gap-4 sm:grid-cols-2">
							<Field.Field data-disabled={offer.knownEly <= 0}>
								<Field.Label for={`utility-${offer.id}`}>Useful to you</Field.Label>
								<InputGroup.Root>
									<InputGroup.Input
										id={`utility-${offer.id}`}
										aria-describedby={`utility-description-${offer.id}`}
										type="number"
										min="0"
										max="100"
										step="any"
										disabled={offer.knownEly <= 0}
										value={utilityPercentByOfferId[offer.id] ?? 100}
										oninput={(event) => updatePersonalInput(offer.id, event, true)}
										onblur={(event) => updatePersonalInput(offer.id, event, true)}
										aria-invalid={!!feedback['utility-' + offer.id]}
									/>
									<InputGroup.Addon align="inline-end">
										<InputGroup.Text>%</InputGroup.Text>
									</InputGroup.Addon>
								</InputGroup.Root>
								<Field.Description id={`utility-description-${offer.id}`}>
									{#if feedback['utility-' + offer.id]}<span class="text-destructive" role="status">
											{feedback['utility-' + offer.id]}
										</span>{:else}
										{offer.knownEly > 0
											? "Scales the offer's known objective Ely value."
											: 'No known Ely base; use a direct value instead.'}
									{/if}
								</Field.Description>
							</Field.Field>

							<Field.Field>
								<Field.Label for={`direct-${offer.id}`}>Direct offer value</Field.Label>
								<InputGroup.Root>
									<InputGroup.Input
										id={`direct-${offer.id}`}
										aria-describedby={`direct-description-${offer.id}`}
										type="number"
										min="0"
										step="1"
										placeholder="Optional"
										value={directElyByOfferId[offer.id] ?? ''}
										oninput={(event) => updatePersonalInput(offer.id, event, false)}
										onblur={(event) => updatePersonalInput(offer.id, event, false)}
										aria-invalid={!!feedback['direct-' + offer.id]}
									/>
									<InputGroup.Addon align="inline-end">
										<InputGroup.Text>Ely</InputGroup.Text>
									</InputGroup.Addon>
								</InputGroup.Root>
								<Field.Description id={`direct-description-${offer.id}`}>
									{#if feedback['direct-' + offer.id]}<span class="text-destructive" role="status">
											{feedback['direct-' + offer.id]}
										</span>{:else}
										Overrides component percentages for this bundle.
									{/if}
								</Field.Description>
							</Field.Field>
						</Field.Group>
					</Card.Content>
					<Card.Footer class="personal-results flex-wrap gap-x-6 gap-y-2" aria-live="polite">
						<p class="text-sm">
							<span class="text-muted-foreground">Personal bundle:</span>
							<strong>{formatEly(personalBundle(personalValueById.get(offer.id)))}</strong>
						</p>
						<p class="text-sm">
							<span class="text-muted-foreground">Personal efficiency:</span>
							<strong>{formatRatio(personalRatio(personalValueById.get(offer.id)))}</strong>
						</p>
					</Card.Footer>
				</Card.Root>
			{/if}
		</Card.Content>

		<Card.Footer class="offer-card__footer flex-col items-stretch gap-3">
			<p class="text-xs leading-relaxed text-foreground/75">
				{offer.valuation === 'exact'
					? `Objective rank #${offer.rank} uses only the frozen, reviewed valuation snapshot.`
					: offer.valuation === 'partial'
						? 'The known components form a lower bound; this offer is excluded from exact ranks.'
						: 'This offer remains visible but is excluded from exact numeric ranks.'}
			</p>
			<FlashSaleCaveats offerName={offer.name} caveats={offer.caveats} note={offer.note} />
		</Card.Footer>
	</Card.Root>
{/snippet}

<div class="flash-sale-route tool-space" data-view-mode={viewMode} data-layout={layoutMode}>
	<ToolTitle>
		<ToggleGroup.Root
			type="single"
			variant="outline"
			value={layoutMode}
			onValueChange={(value) => {
				if (value === 'compact' || value === 'detailed') layoutMode = value;
			}}
			aria-label="Offer display"
		>
			<ToggleGroup.Item value="compact">
				<LayoutGridIcon aria-hidden="true" />Overview
			</ToggleGroup.Item>
			<ToggleGroup.Item value="detailed">
				<LayoutListIcon aria-hidden="true" />Detailed
			</ToggleGroup.Item>
		</ToggleGroup.Root>
	</ToolTitle>
	<header class="sale-head sf-panel sf-highlight">
		<div>
			<div class="eyeline">
				{saleStatusLabel(data.meta.status)} · {data.meta.region} · {data.meta.currency}
			</div>
			<h2>{data.meta.title}</h2>
			<div class="dates">
				<CalendarDaysIcon size={16} />{formatDate(data.meta.startsAt)} – {formatDate(
					data.meta.endsAt
				)}
			</div>
			<div class="reference">
				{#if officialPostUrl}<a target="_blank" rel="noreferrer" href={officialPostUrl}>
						Announcement <ExternalLinkIcon size={14} />
					</a>{/if}
				{#if posterUrl}<a href={posterUrl} target="_blank" rel="noreferrer">
						{posterCycleLabel} poster <ExternalLinkIcon size={14} />
					</a>{/if}
			</div>
		</div>
		{#if layoutMode === 'detailed'}
			{#if featuredOffer}
				<div class="leader">
					<b>
						<TrophyIcon size={15} />
						{featuredOffer.rank === 1 ? 'Objective cycle leader' : 'Featured offer'}
					</b>{featuredOffer.name}<strong>{objectiveRatio(featuredOffer)}</strong>
				</div>
			{/if}
			{#if posterUrl && localPoster}
				{#key posterUrl}
					{#if posterPreviewFailed}<small role="status">Poster preview unavailable</small>
					{:else}<a class="poster" href={posterUrl} target="_blank" rel="noreferrer">
							<img
								src={localPoster}
								alt={poster?.title ?? 'Open official poster'}
								style:object-position={'center ' + (poster?.positionPercent ?? 50) + '%'}
								onerror={() => (failedPosterUrl = posterUrl)}
							/>
						</a>{/if}
				{/key}
			{/if}
		{:else}
			<img class="pet" src="/art/priring_03.png" alt="" />
		{/if}
	</header>
	<Card.Root class="comparison-panel mt-4">
		<Card.Content class="comparison-panel__grid grid gap-6 lg:grid-cols-2">
			<Field.Set class="cycle-field">
				<Field.Legend variant="label">Sale cycle</Field.Legend>
				<Field.Description>Rankings apply within one cycle.</Field.Description>
				{#if data.cycleViews.length > 1}
					<div class="cycle-toggle" role="radiogroup" aria-label="Select sale cycle">
						{#each data.cycleViews as cycle (cycle.id)}
							<label
								class="cycle-toggle__item"
								title={cycle.label}
								data-current={cycle.status === 'current'}
							>
								<input
									class="sr-only"
									type="radio"
									name="flash-sale-cycle"
									value={cycle.id}
									aria-label={`${cycle.label}${cycle.status === 'current' ? ' (current)' : ''}`}
									checked={selectedCycleId === cycle.id}
									onchange={() => (selectedCycleId = cycle.id)}
								/>
								<span>{cycle.label.split(' · ')[0]}</span>
								{#if cycle.status === 'current'}
									<span class="sr-only">(current)</span>
								{/if}
							</label>
						{/each}
					</div>
				{:else if selectedCycle}
					<div class="mt-3"><Badge variant="secondary">{selectedCycle.label}</Badge></div>
				{/if}
			</Field.Set>

			<Field.Set class="view-field">
				<Field.Legend variant="label">Comparison view</Field.Legend>
				<Field.Description>
					Personal values stay in this tab. Objective ranks stay fixed.
				</Field.Description>
				<div class="view-toggle" role="radiogroup" aria-label="Select comparison view">
					<label class="view-toggle__item">
						<input
							class="sr-only"
							type="radio"
							name="flash-sale-view"
							value="objective"
							checked={viewMode === 'objective'}
							onchange={() => (viewMode = 'objective')}
						/>
						<ShieldCheckIcon aria-hidden="true" />
						<span>Objective</span>
					</label>
					<label class="view-toggle__item">
						<input
							class="sr-only"
							type="radio"
							name="flash-sale-view"
							value="personal"
							checked={viewMode === 'personal'}
							onchange={() => (viewMode = 'personal')}
						/>
						<UserRoundIcon aria-hidden="true" />
						<span>Personal</span>
					</label>
				</div>
			</Field.Set>
		</Card.Content>
		{#if selectedCycle}
			<Card.Footer class="comparison-panel__footer flex-wrap justify-between gap-3">
				<p class="text-xs text-foreground/75">
					{formatDateTime(selectedCycle.startsAt)} – {formatDateTime(selectedCycle.endsAt)}
				</p>
				<Badge variant={selectedCycle.status === 'current' ? 'secondary' : 'outline'}>
					{cycleStatusLabel(selectedCycle.status)}
				</Badge>
			</Card.Footer>
		{/if}
	</Card.Root>

	{#if viewMode === 'personal' && layoutMode === 'compact'}
		<div class="compact-personal-note">
			<p>Sorted by your estimates. Open an offer to adjust its value.</p>
			<Button variant="ghost" size="sm" onclick={resetPersonalInputs}>
				<RotateCcwIcon data-icon="inline-start" aria-hidden="true" />Reset estimates
			</Button>
		</div>
	{:else if viewMode === 'personal'}
		<Card.Root class="personal-panel mt-5" size="sm">
			<Card.Header>
				<Card.Title><h2>Your estimates</h2></Card.Title>

				<Card.Description>
					Set how much of an offer's known value is useful to you, or enter your own total Ely
					value. A direct offer value overrides its utility percentage. Nothing is saved or sent.
				</Card.Description>
			</Card.Header>
			<Card.Footer class="flex-wrap gap-2">
				<Button variant="outline" size="sm" onclick={resetPersonalInputs}>
					<RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
					Reset personal inputs
				</Button>
				{#each selectedCycle?.offers.filter((o) => personalRankById.get(o.id) === 1) ?? [] as leader (leader.id)}
					<Button variant="link" size="sm" href={'#offer-' + leader.id}>Jump to personal #1</Button>
				{/each}
			</Card.Footer>
		</Card.Root>
	{/if}

	{#if selectedCycle}
		<section class="offer-section mt-6" aria-labelledby="selected-cycle-heading">
			<div class="offer-section__heading flex flex-wrap items-end justify-between gap-4">
				<div>
					<h2 id="selected-cycle-heading">
						{selectedCycle.label} <i class="sheen" aria-hidden="true"></i>
					</h2>
					<p class="text-muted-foreground mt-1 text-sm">
						Only fully valued offers receive an objective rank.
					</p>
				</div>
				<div
					class="flex flex-wrap gap-2"
					role="group"
					aria-label={`${selectedCycle.label} completeness`}
				>
					<Badge variant="secondary">
						{selectedCycle.capturedOffers}/{selectedCycle.expectedOffers} captured
					</Badge>
					<Badge variant="outline">{selectedCycle.exactOffers} exact</Badge>
					{#if selectedCycle.partialOffers > 0}
						<Badge variant="outline">{selectedCycle.partialOffers} partial</Badge>
					{/if}
					{#if selectedCycle.uniqueOffers > 0}
						<Badge variant="outline">{selectedCycle.uniqueOffers} unique</Badge>
					{/if}
					{#if selectedCycle.pendingOffers + selectedCycle.unverifiedOffers > 0}
						<Badge variant="outline">
							{selectedCycle.pendingOffers + selectedCycle.unverifiedOffers} need review
						</Badge>
					{/if}
				</div>
			</div>

			{#if selectedCycle.offers.length > 0}
				{#if data.purchaseNotice}
					<Alert.Root class="mt-5" role="note">
						<InfoIcon aria-hidden="true" />
						<Alert.Description>{data.purchaseNotice}</Alert.Description>
					</Alert.Root>
				{/if}
				{#if layoutMode === 'compact'}
					<div class="compact-offers">
						<FlashSaleOfferGrid
							offers={viewMode === 'personal'
								? compactOffers.toSorted(
										(a, b) => (a.personalRank ?? Infinity) - (b.personalRank ?? Infinity)
									)
								: compactOffers}
							personal={viewMode === 'personal'}
							oninspect={inspectOffer}
						/>
					</div>
				{:else}
					<ul class="offer-grid mt-6 grid gap-6">
						{#each selectedCycle.offers as offer (offer.id)}
							<li class="offer-item min-w-0" id={'offer-' + offer.id}>
								{@render offerCard(offer)}
							</li>
						{/each}
					</ul>
				{/if}
			{:else}
				<Empty.Root class="mt-6 min-h-56 border">
					<Empty.Header>
						<Empty.Media variant="icon"><PackageSearchIcon aria-hidden="true" /></Empty.Media>
						<Empty.Title>No captured offers in this cycle</Empty.Title>
						<Empty.Description>
							The cycle is listed, but no reviewed offer rows are available yet.
						</Empty.Description>
					</Empty.Header>
				</Empty.Root>
			{/if}
		</section>
	{/if}

	<Separator class="my-10" />

	<section
		class="notes-grid grid gap-4 lg:grid-cols-2 min-[1520px]:grid-cols-3"
		aria-label="Flash sale data notes"
	>
		<Card.Root class="notes-card" data-note="coverage">
			<Card.Header>
				<div class="notes-card__eyebrow flex items-center gap-2 text-secondary-foreground">
					<GaugeIcon class="size-5" aria-hidden="true" />
					<p class="text-sm font-medium">Coverage</p>
				</div>
				<Card.Title><h2>Data completeness</h2></Card.Title>
				<Card.Description>
					What is captured, rankable, and still awaiting a decision.
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<dl class="grid grid-cols-2 gap-4 sm:grid-cols-3">
					<div>
						<dt class="text-xs text-muted-foreground">Captured offers</dt>
						<dd class="mt-1 text-xl font-semibold">
							{data.completeness.capturedOffers}/{data.completeness.expectedOffers}
						</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Exact offers</dt>
						<dd class="mt-1 text-xl font-semibold">{data.completeness.exactOffers}</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Partial bounds</dt>
						<dd class="mt-1 text-xl font-semibold">{data.completeness.partialOffers}</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Unique offers</dt>
						<dd class="mt-1 text-xl font-semibold">{data.completeness.uniqueOffers}</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Pending values</dt>
						<dd class="mt-1 text-xl font-semibold">{data.completeness.pendingOffers}</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Unverified offers</dt>
						<dd class="mt-1 text-xl font-semibold">{data.completeness.unverifiedOffers}</dd>
					</div>
				</dl>
				{#if data.completeness.notes.length > 0}
					<ul class="mt-6 flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground">
						{#each data.completeness.notes as note (`completeness-${note}`)}
							<li>{note}</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
			<Card.Footer>
				<p class="text-xs text-foreground/75">
					{data.completeness.percent}% of expected offers captured.
				</p>
			</Card.Footer>
		</Card.Root>

		<Card.Root class="notes-card" data-note="evidence">
			<Card.Header>
				<div class="notes-card__eyebrow flex items-center gap-2 text-secondary-foreground">
					<Clock3Icon class="size-5" aria-hidden="true" />
					<p class="text-sm font-medium">Evidence</p>
				</div>
				<Card.Title><h2>Source and review</h2></Card.Title>
				<Card.Description>
					Frozen sale data and valuations make each comparison reproducible.
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<dl class="grid gap-4 sm:grid-cols-2">
					<div>
						<dt class="text-xs text-muted-foreground">Sale reviewed</dt>
						<dd class="mt-1 font-medium">{formatDate(data.review.reviewedAt)}</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Valuations as of</dt>
						<dd class="mt-1 font-medium">{formatDate(data.review.valuationAsOf)}</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Capture status</dt>
						<dd class="mt-1 font-medium">{data.review.captureStatus}</dd>
					</div>
					<div>
						<dt class="text-xs text-muted-foreground">Source post</dt>
						<dd class="mt-1 font-medium">{data.meta.sourcePostId}</dd>
					</div>
				</dl>
			</Card.Content>
			<Card.Footer class="flex-wrap gap-2">
				{#each data.sources as source (source.id)}
					<Button
						class="sale-link"
						href={source.url}
						target="_blank"
						rel="noreferrer"
						variant="outline"
						size="sm"
					>
						{source.label}
						<ExternalLinkIcon data-icon="inline-end" aria-hidden="true" />
					</Button>
				{/each}
			</Card.Footer>
		</Card.Root>

		<Card.Root class="notes-card" data-note="method">
			<Card.Header>
				<div class="notes-card__eyebrow flex items-center gap-2 text-secondary-foreground">
					<SparklesIcon class="size-5" aria-hidden="true" />
					<p class="text-sm font-medium">Method</p>
				</div>
				<Card.Title><h2>How ranks work</h2></Card.Title>
				<Card.Description>{data.methodSummary}</Card.Description>
			</Card.Header>
			<Card.Content>
				<ol
					class="flex list-decimal flex-col gap-3 pl-5 text-sm leading-relaxed text-muted-foreground"
				>
					{#each data.methodSteps as step (`method-${step}`)}
						<li>{step}</li>
					{/each}
				</ol>
			</Card.Content>
			<Card.Footer>
				<p class="text-xs text-foreground/75">
					Objective results use the sale’s original valuation snapshot.
				</p>
			</Card.Footer>
		</Card.Root>
	</section>
</div>

<Sheet.Root
	open={inspectedOffer !== undefined}
	onOpenChange={(open) => {
		if (!open) inspectedOfferId = null;
	}}
>
	<Sheet.Content
		bind:ref={detailPanel}
		class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[52rem]"
		showCloseButton={false}
		onOpenAutoFocus={(event) => {
			event.preventDefault();
			detailPanel
				?.querySelector<HTMLButtonElement>('[data-slot="sheet-close"]')
				?.focus({ preventScroll: true });
		}}
		onCloseAutoFocus={(event) => {
			event.preventDefault();
			inspectTrigger?.focus();
		}}
	>
		<div class="flash-sale-route tool-space flash-sale-detail-surface">
			<Sheet.Header>
				<div class="flex items-center justify-between gap-3">
					<Sheet.Title>Package details</Sheet.Title>
					<Sheet.Close data-slot="sheet-close">
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="icon"
								class="min-h-10 min-w-10"
								aria-label="Close package details"
							>
								<XIcon aria-hidden="true" />
							</Button>
						{/snippet}
					</Sheet.Close>
				</div>
				<Sheet.Description>
					Bundle contents, reviewed values, and buying guidance.
				</Sheet.Description>
			</Sheet.Header>
			<div class="flash-sale-page detail-panel-body">
				{#if inspectedOffer}
					<div class="offer-item">{@render offerCard(inspectedOffer)}</div>
				{/if}
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>

<style>
	.sale-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20px;
		position: relative;
		overflow: hidden;
		isolation: isolate;
		padding: 22px 24px;
	}
	.sale-head h2 {
		font: 640 36px/1.08 var(--font-display);
		letter-spacing: -0.04em;
		margin-block: 5px 10px;
	}
	.sale-head .eyeline {
		color: var(--warm);
	}
	.sale-head .dates,
	.leader b,
	.reference,
	.compact-personal-note,
	.cycle-toggle,
	.view-toggle,
	.cycle-toggle__item,
	.view-toggle__item {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.dates,
	.compact-personal-note {
		color: var(--soft);
		font-size: 14px;
	}
	.reference {
		margin-top: 8px;
		gap: 18px;
	}
	.reference a {
		font-weight: 620;
	}
	.pet {
		position: absolute;
		right: 21px;
		top: 2px;
		bottom: 0;
		height: 100%;
		object-fit: contain;
		z-index: -1;
		filter: drop-shadow(0 3px 6px #07092629);
	}
	.leader {
		border-left: 1px solid var(--control);
		padding: 5px 18px;
		max-width: 31%;
		font-size: 15px;
	}
	.leader b {
		color: var(--warm);
		margin-bottom: 4px;
		font-size: 14px;
	}
	.leader strong {
		display: block;
		font-size: 20px;
		color: var(--ice);
		margin-top: 6px;
	}
	.poster img {
		width: 238px;
		height: 136px;
		border-radius: 12px;
		object-fit: cover;
		border: 1px solid var(--control);
	}
	.flash-sale-route :global(.comparison-panel) {
		gap: 14px;
	}
	.flash-sale-route :global(.comparison-panel__grid) {
		display: grid;
		grid-template-columns: minmax(0, 1.7fr) minmax(264px, 1fr);
		gap: 16px;
	}
	.flash-sale-route :global(fieldset) {
		min-width: 0;
		gap: 7px;
	}
	.flash-sale-route :global(legend) {
		font-size: 16px;
		font-weight: 670;
		margin-bottom: 5px;
	}
	.flash-sale-route :global(.comparison-panel__footer) {
		background: var(--hover);
		padding-block: 11px;
	}
	.cycle-toggle,
	.view-toggle {
		gap: 6px;
		margin-top: auto;
		padding-top: 6px;
	}
	.cycle-toggle__item,
	.view-toggle__item {
		font-size: 14px;
		font-weight: 570;
		position: relative;
		min-height: 38px;
		padding: 7px 12px;
		border: 1px solid var(--control);
		border-radius: 9px;
		cursor: pointer;
		justify-content: center;
		color: var(--soft);
		background: var(--field);
	}
	.view-toggle__item {
		flex: 1;
	}
	.cycle-toggle__item:hover,
	.view-toggle__item:hover {
		color: var(--ink);
	}
	label:has(input:checked) {
		border-color: var(--lit);
		color: var(--ink);
		background: var(--shade);
	}
	label:has(input:focus-visible) {
		outline: 2px solid var(--lit);
		outline-offset: 2px;
	}
	label :global(svg) {
		width: 16px;
		height: 16px;
	}
	.cycle-toggle__item[data-current='true']:after {
		content: '';
		width: 7px;
		height: 7px;
		background: var(--ice);
		border-radius: 50%;
	}
	.compact-personal-note {
		padding: 12px 0 0;
		justify-content: space-between;
	}
	.offer-section__heading {
		align-items: center;
	}
	.compact-offers {
		margin-top: 18px;
	}
	.offer-grid {
		gap: 18px;
	}
	.offer-card__metrics {
		grid-column: 1/-1;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 16px;
		border-top: 1px solid var(--line);
		padding: 16px 0 0;
		margin-top: 12px;
	}
	.offer-card__metrics dd {
		color: var(--ink);
		font-size: 18px;
		font-weight: 680;
		overflow-wrap: anywhere;
	}
	.offer-card__metrics [data-metric='efficiency'] dd {
		color: var(--ice);
	}
	.offer-card__body {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(200px, 1fr);
		gap: 22px;
	}
	.evidence-item {
		background: var(--field);
		padding: 14px 16px;
		border-radius: 12px;
		font-size: 14px;
	}
	.evidence-item + .evidence-item {
		margin-top: 10px;
	}
	.evidence-item__title,
	.evidence-item__values,
	.evidence-item__summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.evidence-item__title {
		font-weight: 610;
		min-width: 0;
		overflow-wrap: anywhere;
		color: var(--lit);
	}
	.evidence-item__values {
		gap: 22px;
	}
	.evidence-item__values dt,
	.evidence-item__source {
		color: var(--soft);
		font-size: 13px;
	}
	.evidence-item__review {
		display: grid;
		gap: 8px;
		margin-top: 10px;
		overflow-wrap: anywhere;
		line-height: 1.55;
	}
	.offer-card__guidance {
		display: flex;
		flex-direction: column;
		gap: 16px;
		overflow-wrap: anywhere;
	}
	.flash-sale-detail-surface {
		height: 100%;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	.detail-panel-body {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1px 20px 32px;
		scrollbar-width: thin;
	}
	.detail-panel-body .offer-card__body {
		display: block;
	}
	.detail-panel-body .offer-card__guidance {
		margin-top: 14px;
	}
	.flash-sale-route :global(.personal-offer-card) {
		background: var(--tint);
	}
	.flash-sale-route :global(.offer-card__header) {
		grid-template-columns: 1fr;
	}
	@media (max-width: 960px) {
		.sale-head {
			flex-wrap: wrap;
		}
		.poster img {
			max-width: 180px;
		}
		.leader {
			margin-left: auto;
		}
		.flash-sale-route :global(.comparison-panel__grid) {
			grid-template-columns: 1fr;
		}
		.view-toggle__item {
			flex: none;
		}
	}
	@media (max-width: 760px) {
		.sale-head {
			padding: 15px 16px;
			gap: 13px;
		}
		.sale-head h2 {
			font-size: 28px;
			margin: 5px 0;
		}
		.sale-head .pet {
			height: 72px;
			top: 0;
			right: -3px;
			opacity: 0.53;
		}
		.sale-head .reference {
			gap: 15px;
			font-size: 13px;
		}
		.sale-head .dates {
			font-size: 13px;
		}
		.leader {
			padding: 5px 0;
			border: none;
			margin: 0;
			max-width: 100%;
		}
		.poster,
		.poster img {
			width: 100%;
			max-width: 100%;
		}
		.cycle-toggle__item,
		.view-toggle__item {
			font-size: 13px;
			flex: auto;
			padding: 7px 9px;
		}
		.offer-card__metrics {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px;
		}
		.offer-card__metrics dd {
			font-size: 15px;
		}
		.offer-card__body {
			grid-template-columns: 1fr;
		}
		.detail-panel-body {
			padding-inline: 12px;
		}
		.evidence-item {
			padding: 12px;
		}
	}
	:global(.notes-card .sale-link) {
		max-width: 100%;
		white-space: normal;
		height: auto;
		padding-block: 8px;
		text-align: left;
		overflow-wrap: anywhere;
	}
	.offer-item {
		scroll-margin-top: 12px;
	}
</style>
