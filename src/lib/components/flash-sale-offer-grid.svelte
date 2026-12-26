<script lang="ts">
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import PackageSearchIcon from '@lucide/svelte/icons/package-search';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';

	type OverviewOffer = {
		id: string;
		name: string;
		rank: number | null;
		valuation: string;
		statusLabel: string;
		price: string;
		bundle: string;
		efficiency: string;
		stock: string;
		stockScope: string;
		contents: { name: string; quantity: number | null }[];
		personalRank?: number | null;
		personalBundle?: string;
		personalEfficiency?: string;
	};

	let {
		offers,
		personal,
		oninspect
	}: {
		offers: OverviewOffer[];
		personal: boolean;
		oninspect: (id: string) => void;
	} = $props();

	function contentLabel(item: OverviewOffer['contents'][number]): string {
		return item.quantity === null ? item.name : `${item.name} ×${item.quantity}`;
	}
</script>

<div class="offer-overview">
	<ul class="overview-grid" aria-label="Flash sale offers">
		{#each offers as offer (offer.id)}
			<li class="overview-item">
				<Card.Root
					class="overview-card"
					data-rank={offer.rank ?? 'unranked'}
					data-valuation={offer.valuation}
				>
					<Card.Header class="overview-card__header">
						<div class="overview-identity">
							<div class="overview-icon"><PackageSearchIcon aria-hidden="true" /></div>
							<div class="overview-heading">
								<Card.Title><h3 class="overview-title">{offer.name}</h3></Card.Title>
								<div class="overview-badges">
									<Badge variant={offer.rank !== null ? 'secondary' : 'outline'}>
										{offer.rank !== null
											? `#${offer.rank} ${offer.statusLabel}`
											: offer.statusLabel}
									</Badge>
									{#if personal && offer.personalRank != null}
										<Badge variant="outline">Personal #{offer.personalRank}</Badge>
									{/if}
								</div>
							</div>
						</div>
					</Card.Header>

					<Card.Content class="overview-card__content">
						<dl class="overview-metrics">
							<div class="overview-metric">
								<dt>Price</dt>
								<dd>{offer.price}</dd>
							</div>
							<div class="overview-metric overview-metric--efficiency">
								<dt>Objective Ely / LTC</dt>
								<dd>{offer.efficiency}</dd>
							</div>
						</dl>
						<p class="overview-value">
							<span>Objective value</span><strong>{offer.bundle}</strong>
						</p>
						<div class="overview-contents" role="group" aria-label="Bundle contents preview">
							{#each offer.contents.slice(0, 2) as item, index (`${offer.id}-${index}`)}
								<p class="overview-content-line">
									<span class="truncate" title={contentLabel(item)}>{contentLabel(item)}</span>
									{#if index === 1 && offer.contents.length > 2}
										<span
											class="overview-more"
											aria-label={`${offer.contents.length - 2} more item types in details`}
										>
											+{offer.contents.length - 2} more
										</span>
									{/if}
								</p>
							{/each}
						</div>
						{#if personal}
							<div class="overview-personal">
								<span>Your estimate</span>
								<strong>{offer.personalBundle ?? 'Not valued'}</strong>
								<span>{offer.personalEfficiency ?? 'Not ranked'}</span>
							</div>
						{/if}
					</Card.Content>

					<Card.Footer class="overview-card__footer">
						<div class="overview-stock">
							<p>Stock / limit <strong>{offer.stock}</strong></p>
							{#if offer.stockScope}<span>{offer.stockScope}</span>{/if}
						</div>
						<Button
							variant="outline"
							size="sm"
							class="min-h-10 shrink-0"
							aria-label={`View details for ${offer.name}`}
							onclick={() => oninspect(offer.id)}
						>
							View details
							<ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
						</Button>
					</Card.Footer>
				</Card.Root>
			</li>
		{/each}
	</ul>
</div>

<style>
	.overview-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(310px, 100%), 1fr));
		gap: 16px;
	}
	.overview-item,
	.overview-heading {
		min-width: 0;
	}
	.overview-item :global(.overview-card) {
		height: 100%;
		gap: 13px;
		--card-spacing: 16px;
		transition: border-color 0.18s;
	}
	.overview-item :global(.overview-card:hover) {
		border-color: var(--control);
	}
	.overview-item :global(.overview-card[data-rank='1']) {
		border-color: color-mix(in srgb, var(--warm) 55%, var(--line));
		background: linear-gradient(145deg, var(--tint), var(--ui) 65%);
	}
	.overview-identity,
	.overview-badges,
	.overview-icon,
	.overview-value,
	.overview-content-line,
	.overview-personal {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.overview-identity {
		align-items: flex-start;
		gap: 11px;
	}
	.overview-icon {
		width: 38px;
		aspect-ratio: 1;
		flex: none;
		justify-content: center;
		border-radius: 11px;
		background: var(--shade);
		color: var(--lit);
	}
	.overview-icon :global(svg) {
		width: 20px;
	}
	.overview-title {
		overflow-wrap: anywhere;
	}
	.overview-badges {
		flex-wrap: wrap;
		margin-top: 7px;
	}
	.overview-metrics {
		display: grid;
		grid-template-columns: 1fr 1.45fr;
		gap: 10px;
	}
	.overview-metric {
		padding: 9px 10px;
		border-radius: 10px;
		background: var(--field);
	}
	dt,
	.overview-value,
	.overview-contents,
	.overview-stock,
	.overview-personal {
		font-size: 13px;
		color: var(--soft);
	}
	dd {
		font-weight: 680;
		letter-spacing: -0.02em;
		font-size: 17px;
		overflow-wrap: anywhere;
	}
	.overview-metric--efficiency dd,
	.overview-personal strong {
		color: var(--ice);
	}
	.overview-value,
	.overview-content-line,
	.overview-personal {
		justify-content: space-between;
	}
	.overview-value {
		padding: 11px 0;
		border-bottom: 1px solid var(--line);
	}
	.overview-value strong,
	.overview-stock strong {
		color: var(--ink);
	}
	.overview-contents {
		margin-top: 8px;
		line-height: 1.65;
	}
	.overview-more {
		color: var(--lit);
		flex: none;
	}
	.overview-personal {
		margin-top: 10px;
		flex-wrap: wrap;
	}
	.overview-item :global(.overview-card__footer) {
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
		margin-top: auto;
		padding-block: 12px;
	}
</style>
