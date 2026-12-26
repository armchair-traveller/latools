<script lang="ts">
	import { onMount } from 'svelte';
	import { remember } from '#lib/library.svelte.ts';
	const draftKey = 'latools:equipment-score:v1';
	let ready = $state(false);
	let unsaved = $state(false);
	import ToolTitle from '#lib/components/tool-title.svelte';

	import { asset } from '$app/paths';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
	import InfoIcon from '@lucide/svelte/icons/info';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import * as Alert from '#lib/components/ui/alert/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import * as Select from '#lib/components/ui/select/index.ts';
	import * as Table from '#lib/components/ui/table/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import {
		EQUIPMENT_SCORE_KIND_CONFIGS as configs,
		EQUIPMENT_SCORE_KIND_GROUPS as groups,
		EQUIPMENT_SCORE_EXAMPLES as examples,
		EQUIPMENT_SCORE_GRADE_LABELS as gradeLabels,
		EQUIPMENT_SCORE_PROFILE_LABELS as profileLabels,
		EQUIPMENT_SCORE_SOURCE as source,
		EQUIPMENT_SCORE_SOURCE_NOTE as sourceNote,
		calculateEquipmentScore,
		getEquipmentScoreRating,
		parseEquipmentScoreInput,
		type EquipmentScoreKind,
		type EquipmentScoreGrade,
		type EquipmentScoreProfile
	} from '#lib/equipment-score.js';

	const profiles: EquipmentScoreProfile[] = ['strMag', 'weapon', 'balance'];
	let kind = $state<EquipmentScoreKind>('weapon');
	let grade = $state<EquipmentScoreGrade>('base');
	let profile = $state<EquipmentScoreProfile>('strMag');
	let inputs = $state<Record<string, string>>({});
	let announcement = $state('');
	let config = $derived(configs[kind]);
	let values = $derived(
		Object.fromEntries(
			Object.entries(inputs).map(([key, value]) => [key, parseEquipmentScoreInput(value)])
		)
	);
	let result = $derived(calculateEquipmentScore(kind, grade, profile, values));
	let rating = $derived(getEquipmentScoreRating(result.score));
	let transcendenceRating = $derived(getEquipmentScoreRating(result.transcendenceScore));
	let hasExample = $derived(Object.keys(examples[kind]).length > 0);
	let hasReferenceRows = $derived(result.rows.some((row) => !row.includeInTotal));
	let hasOverMax = $derived(result.rows.some((row) => row.current > row.max));
	const format = (value: number, decimals = 0) =>
		value.toLocaleString('en-US', {
			minimumFractionDigits: decimals,
			maximumFractionDigits: decimals
		});

	function selectKind(value: string) {
		if (!Object.hasOwn(configs, value) || value === kind) return;
		kind = value as EquipmentScoreKind;
		grade = configs[kind].grades[0];
		inputs = {};
		announcement = `${configs[kind].label} selected. Option values cleared.`;
	}

	function selectGrade(value: string) {
		if (config.grades.includes(value as EquipmentScoreGrade)) grade = value as EquipmentScoreGrade;
	}

	function selectProfile(value: string) {
		if (profiles.includes(value as EquipmentScoreProfile)) profile = value as EquipmentScoreProfile;
	}

	function loadExample() {
		inputs = Object.fromEntries(
			Object.entries(examples[kind]).map(([key, value]) => [key, String(value)])
		);
		announcement = `Wiki example loaded for ${config.label}.`;
	}

	function reset() {
		inputs = {};
		announcement = 'Option values cleared.';
	}
	onMount(() => {
		try {
			const draft = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
			if (draft && typeof draft.kind === 'string' && Object.hasOwn(configs, draft.kind)) {
				selectKind(draft.kind);
				selectGrade(draft.grade);
				selectProfile(draft.profile);
				const allowed = new Set(result.rows.map((r) => r.key));
				inputs = Object.fromEntries(
					Object.entries(draft.inputs ?? {}).filter(
						(pair): pair is [string, string] => allowed.has(pair[0]) && typeof pair[1] === 'string'
					)
				);
			}
		} catch {
			unsaved = true;
		}
		ready = true;
	});
	$effect(() => {
		if (!ready) return;
		try {
			localStorage.setItem(draftKey, JSON.stringify({ kind, grade, profile, inputs }));
			unsaved = false;
		} catch {
			unsaved = true;
		}
		remember('equipment-score', {
			title: format(result.score, 2),
			unit: 'points',
			detail: config.label + ' · ' + gradeLabels[grade]
		});
	});
</script>

<svelte:head>
	<title>Equipment Score · LaTale Tools</title>
	<meta
		name="description"
		content="Score your LaTale equipment with RamuWiki’s option weights, upgrade values, accuracy penalties, and comparison formulas. Supports 16 equipment types."
	/>
	<meta property="og:title" content="Equipment Score · LaTale Tools" />
	<meta
		property="og:description"
		content="Compare your equipment’s options with the community wiki’s weighted scoring model."
	/>
</svelte:head>

<div class="tool-space equipment-page">
	<ToolTitle>
		<div class="tool-actions">
			<Button variant="outline" onclick={loadExample} disabled={!hasExample}>
				<FlaskConicalIcon data-icon="inline-start" />
				{hasExample ? 'Load wiki example' : 'No wiki example'}
			</Button>
			<Button variant="ghost" size="sm" onclick={reset} disabled={!Object.keys(inputs).length}>
				<RotateCcwIcon data-icon="inline-start" /> Clear values
			</Button>
		</div>
	</ToolTitle>
	{#if unsaved}<p role="status">
			Browser storage is unavailable. Changes will last until you leave this page.
		</p>{/if}

	<section class="configuration sf-panel" aria-label="Equipment settings">
		<Field.FieldGroup class="score-fields">
			<Field.Field>
				<Field.FieldLabel for="equipment-kind">Equipment</Field.FieldLabel>
				<Select.Root type="single" bind:value={() => kind, selectKind}>
					<Select.Trigger role="combobox" id="equipment-kind" class="w-full">
						<span class="equipment-name">
							<img
								width="26"
								height="26"
								src={asset(`equipment-score/${kind}.png`)}
								alt=""
							/>{config.label}
						</span>
					</Select.Trigger>
					<Select.Content aria-label="Equipment type">
						{#each groups as group (group.label)}
							<Select.Group>
								<Select.Label>{group.label}</Select.Label>
								{#each group.kinds as option (option)}
									<Select.Item value={option} label={configs[option].label}>
										{configs[option].label}
									</Select.Item>
								{/each}
							</Select.Group>
						{/each}
					</Select.Content>
				</Select.Root>
			</Field.Field>
			<Field.Field>
				<Field.FieldLabel id="equipment-grade-label">Upgrade stage</Field.FieldLabel>
				<ToggleGroup.Root
					type="single"
					bind:value={() => grade, selectGrade}
					variant="outline"
					class="w-full"
					aria-labelledby="equipment-grade-label"
				>
					{#each config.grades as option (option)}
						<ToggleGroup.Item value={option} class="flex-1">{gradeLabels[option]}</ToggleGroup.Item>
					{/each}
				</ToggleGroup.Root>
			</Field.Field>
			<Field.Field>
				<Field.FieldLabel for="equipment-profile">Scoring profile</Field.FieldLabel>
				<Select.Root type="single" bind:value={() => profile, selectProfile}>
					<Select.Trigger role="combobox" id="equipment-profile" class="w-full">
						{profileLabels[profile]}
					</Select.Trigger>
					<Select.Content aria-label="Scoring profile">
						<Select.Group>
							{#each profiles as option (option)}
								<Select.Item value={option} label={profileLabels[option]}>
									{profileLabels[option]}
								</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</Field.Field>
		</Field.FieldGroup>
		<p class="settings-note">
			Changing equipment clears the inputs. Changing the stage or profile keeps your values.
		</p>
	</section>

	<div class="workspace">
		<section class="option-panel" aria-labelledby="options-title">
			<Card.Root class="min-w-0 gap-0 overflow-hidden">
				<Card.Header class="pb-5">
					<Card.Title><h2 id="options-title">{config.label} options</h2></Card.Title>
					<Card.Description>Enter your current values. Scores update as you type.</Card.Description>
					<div class="option-context">
						<Badge variant="secondary">{gradeLabels[grade]}</Badge><span>
							{profileLabels[profile]}
						</span>
					</div>
					{#if config.note}<p class="equipment-note">{config.note}</p>{/if}
				</Card.Header>
				<Card.Content class="px-0">
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head class="pl-5">Option</Table.Head>
								<Table.Head class="text-right">Current</Table.Head>
								<Table.Head class="text-right">Maximum</Table.Head>
								<Table.Head class="text-right">Attainment</Table.Head>
								{#if grade === 'base'}<Table.Head class="text-right">Transcended</Table.Head>{/if}
								<Table.Head class="text-right">Weight</Table.Head>
								<Table.Head class="pr-5 text-right">Points</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each result.rows as row (`${kind}-${row.key}`)}
								<Table.Row>
									<Table.Cell class="pl-5">
										<label for={`option-${row.key}`} class="option-label" title={row.originalLabel}>
											{row.label}
										</label>
										{#if !row.includeInTotal}<Badge variant="outline">Reference only</Badge>{/if}
									</Table.Cell>
									<Table.Cell>
										<Input
											id={`option-${row.key}`}
											type="text"
											inputmode="decimal"
											autocomplete="off"
											class="ml-auto w-24"
											aria-label={`${row.label} current value`}
											placeholder="0"
											aria-describedby={row.current > row.max ? 'above-' + row.key : undefined}
											bind:value={inputs[row.key]}
											onblur={() => {
												if (inputs[row.key])
													inputs[row.key] = String(parseEquipmentScoreInput(inputs[row.key]));
											}}
										/>{#if row.current > row.max}
											<small id={'above-' + row.key} class="block text-destructive">Over max</small>
										{/if}
									</Table.Cell>
									<Table.Cell data-label="Max" class="text-right">
										<span class="number muted">{format(row.max, row.max % 1 ? 1 : 0)}</span>
									</Table.Cell>
									<Table.Cell data-label="Attained" class="text-right">
										<span class="number">{format(row.attainment, 1)}%</span>
									</Table.Cell>
									{#if grade === 'base'}<Table.Cell data-label="Transcended" class="text-right">
											<span class="number muted">{format(row.transcendenceAttainment, 1)}%</span>
										</Table.Cell>{/if}
									<Table.Cell data-label="Weight" class="text-right">
										<span class="number muted">{format(row.weight, 4)}</span>
									</Table.Cell>
									<Table.Cell data-label="Points" class="pr-5 text-right">
										<strong class={['number', row.contribution >= 10 && 'high-contribution']}>
											{format(row.contribution, 2)}
										</strong>
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</Card.Content>
				<Card.Footer class="flex-col items-start gap-2 pt-4">
					<p class="table-note">
						Attainment = current ÷ maximum, capped at 100%. Points = attainment × weight.
					</p>
					{#if hasReferenceRows}<p class="table-note">
							“Reference only” rows show their points but are excluded from both score totals,
							matching the wiki.
						</p>{/if}
					{#if hasOverMax}<p class="table-note">
							Some values exceed this stage’s maximum. Their attainment is capped at 100%.
						</p>{/if}
				</Card.Footer>
			</Card.Root>
		</section>

		<aside class="score-sidebar" aria-label="Equipment score results">
			<Card.Root>
				<Card.Header>
					<Card.Title>
						<h2>Final item score <i class="sheen" aria-hidden="true"></i></h2>
					</Card.Title>
					<Card.Description>
						Weighted option total{config.penalty ? ', after accuracy penalty' : ''}
					</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-col gap-4">
					<div class="score-result" aria-live="polite" aria-atomic="true">
						<output
							class="score-number"
							data-testid="equipment-score"
							aria-label="Final item score"
						>
							{format(result.score, 2)}
						</output>
						<Badge variant={result.score >= 84 ? 'secondary' : 'outline'}>{rating.label}</Badge>
					</div>
					<progress
						value={Math.min(100, result.score)}
						max="100"
						aria-label="Final score out of 100"
					>
						{format(result.score, 2)}
					</progress>
					<p class="score-description">{rating.description}</p>
					{#if result.penalty > 0}
						<div class="penalty-line">
							<span>Accuracy penalty</span><strong class="number">
								−{format(result.penalty, 2)}
							</strong>
						</div>
					{/if}
					{#if grade === 'base'}
						<div class="comparison-result">
							<h3>Transcended score</h3>
							<div class="score-result">
								<output
									class="comparison-number"
									data-testid="transcendence-score"
									aria-label="Transcended score"
								>
									{format(result.transcendenceScore, 2)}
								</output>
								<span class="rating-label">{transcendenceRating.label}</span>
							</div>
							<p class="score-description">
								Projected score after transcending your options. Use this score to compare items.
							</p>
						</div>
					{/if}
					{#if result.comparisonScore !== null}
						<div class="comparison-result">
							<h3>{config.comparisonLabel}</h3>
							<output
								class="comparison-number"
								data-testid="comparison-score"
								aria-label={config.comparisonLabel}
							>
								{format(result.comparisonScore, 2)}
							</output>
							<p class="score-description">Converted with the wiki’s reference formula.</p>
						</div>
					{/if}
				</Card.Content>
			</Card.Root>
			<Card.Root>
				<Card.Header><Card.Title><h2>Score guide</h2></Card.Title></Card.Header>
				<Card.Content>
					<dl class="score-guide">
						<div>
							<dt>90 and above</dt>
							<dd>Mythic</dd>
						</div>
						<div>
							<dt>84 to &lt;90</dt>
							<dd>Near-mythic</dd>
						</div>
						<div>
							<dt>70 to &lt;84</dt>
							<dd>Transcendent</dd>
						</div>
						<div>
							<dt>Below 70</dt>
							<dd>Developing</dd>
						</div>
					</dl>
				</Card.Content>
			</Card.Root>
		</aside>
	</div>

	<section class="methodology" aria-labelledby="methodology-title">
		<div class="reference">
			<span>Data by <strong lang="ko">{source.contributor}</strong></span><a
				href={source.url}
				target="_blank"
				rel="noreferrer"
			>
				Wiki reference <ExternalLinkIcon size={15} />
			</a>
		</div>
		<div class="method-heading">
			<p class="eyebrow">Behind the score</p>
			<h2 id="methodology-title">How the wiki scores equipment</h2>
		</div>
		<div class="method-grid">
			<div>
				<h3>Each option has its own weight</h3>
				<p>
					Equal average percentages across five options can produce different scores. Maximum and
					minimum damage are weighted relative to critical damage; All Stats and Strength/Magic
					account for their HP benefit.
				</p>
			</div>
			<div>
				<h3>Use the correct reference</h3>
				<p>
					Back Attack Damage is treated as a useful option; penetration is excluded from ordinary
					weapon options. Hat scores subtract the reference table’s accuracy shortfall penalty.
				</p>
			</div>
			<div>
				<h3>Compare across equipment sets</h3>
				<p>
					Garden combined armor uses the wiki’s Icarus/Grendel conversion. Tears accessories use its
					Belial conversion. These formulas are applied as published, including results that fall to
					zero.
				</p>
			</div>
			<div>
				<h3>Read grades in context</h3>
				<p>
					Icarus/Grendel tables set a higher bar. The wiki suggests interpreting their grade
					thresholds about 10 points lower; the displayed grade uses the same thresholds as the
					original tool.
				</p>
			</div>
		</div>
		<Alert.Root>
			<InfoIcon />
			<Alert.Title>Reference model</Alert.Title>
			<Alert.Description>
				<p>{sourceNote}</p>
				<p>
					Use these scores alongside your class, dungeon, build, and budget when choosing equipment.
				</p>
			</Alert.Description>
		</Alert.Root>
		<p class="provenance">
			Wiki data snapshot · {source.retrievedAt} · 16 equipment types · 3 scoring profiles
		</p>
	</section>
	<p class="sr-only" role="status">{announcement}</p>
</div>

<style>
	.settings-note {
		margin: 13px 0 0;
		color: var(--muted-foreground);
		font-size: 13px;
	}
	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 280px;
		align-items: start;
		gap: 20px;
		margin-top: 24px;
	}
	.option-panel {
		min-width: 0;
	}
	.option-context {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 6px;
		color: var(--muted-foreground);
		font-size: 13px;
	}
	.equipment-note {
		margin-top: 6px;
		color: var(--ink);
		font-size: 13px;
		line-height: 1.6;
	}
	.option-label {
		display: block;
		min-width: 132px;
		max-width: 170px;
		padding-block: 6px;
		white-space: normal;
		font-size: 13px;
		font-weight: 550;
		line-height: 1.5;
	}
	.number {
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	.muted {
		color: var(--muted-foreground);
	}
	.high-contribution {
		color: var(--ink);
	}
	.table-note {
		color: var(--muted-foreground);
		font-size: 13px;
		line-height: 1.6;
	}
	.score-sidebar {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.score-result {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 8px;
	}
	.score-number,
	.comparison-number {
		font-variant-numeric: tabular-nums;
		font-weight: 650;
		letter-spacing: -0.06em;
		line-height: 1;
	}
	.score-number {
		font-size: 43px;
	}
	.comparison-number {
		display: block;
		margin: 10px 0;
		font-size: 29px;
	}
	progress {
		display: block;
		appearance: none;
		width: 100%;
		height: 7px;
		overflow: hidden;
		border: 0;
		border-radius: 99px;
		background: var(--subtle);
		color: var(--route-accent);
	}
	progress::-webkit-progress-bar {
		border-radius: 99px;
		background: var(--subtle);
	}
	progress::-webkit-progress-value {
		border-radius: 99px;
		background: var(--route-accent);
	}
	progress::-moz-progress-bar {
		border-radius: 99px;
		background: var(--route-accent);
	}
	.score-description {
		color: var(--muted-foreground);
		font-size: 13px;
		line-height: 1.7;
	}
	.penalty-line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding-top: 14px;
		border-top: 1px solid var(--border);
		font-size: 13px;
	}
	.comparison-result {
		border-top: 1px solid var(--border);
		padding-top: 16px;
	}
	.comparison-result h3 {
		font-size: 13px;
		font-weight: 650;
	}
	.rating-label {
		color: var(--muted-foreground);
		font-size: 13px;
	}
	.score-guide {
		display: flex;
		flex-direction: column;
		gap: 12px;
		font-size: 13px;
	}
	.score-guide div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.score-guide dt {
		font-weight: 550;
		font-variant-numeric: tabular-nums;
	}
	.score-guide dd {
		color: var(--muted-foreground);
	}
	.methodology {
		display: flex;
		flex-direction: column;
		gap: 24px;
		margin-top: 32px;
		padding-top: 28px;
		border-top: 1px solid var(--border);
	}
	.method-heading h2 {
		font-family: var(--font-serif);
		font-size: 25px;
		font-weight: 500;
		letter-spacing: -0.02em;
	}
	.method-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24px 40px;
	}
	.method-grid h3 {
		margin-bottom: 7px;
		font-size: 13px;
		font-weight: 650;
	}
	.method-grid p {
		color: var(--muted-foreground);
		font-size: 13px;
		line-height: 1.8;
	}
	.provenance {
		color: var(--muted-foreground);
		font-size: 13px;
	}
	@media (max-width: 1230px) {
		.workspace {
			grid-template-columns: minmax(0, 1fr);
		}
		.score-sidebar {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
	@media (max-width: 600px) {
		.score-sidebar,
		.method-grid {
			grid-template-columns: 1fr;
		}
		.workspace {
			gap: 16px;
		}
		.methodology {
			gap: 20px;
		}
	}

	.configuration :global(.score-fields) {
		display: grid;
		grid-template-columns: 1fr 1fr 1fr;
		gap: 18px;
	}
	.equipment-name {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.score-number,
	.high-contribution {
		color: var(--ice);
	}
	.comparison-number {
		color: var(--lit);
	}
	.option-panel :global(input) {
		text-align: right;
		min-width: 72px;
		width: 86px;
	}
	.option-panel .option-label {
		font-size: 14px;
		min-width: 113px;
	}
	@media (min-width: 1231px) {
		.score-sidebar {
			position: sticky;
			top: 16px;
		}
	}
	@media (max-width: 1230px) {
		.score-sidebar {
			order: -1;
		}
	}
	@media (max-width: 760px) {
		.configuration :global(.score-fields) {
			grid-template-columns: 1fr 1fr;
			gap: 12px;
		}
		.configuration :global(.score-fields > [data-slot='field']:first-child),
		.configuration :global(.score-fields > [data-slot='field']:nth-child(2)) {
			grid-column: 1/-1;
		}
		.configuration :global(.score-fields > [data-slot='field']:last-child) {
			grid-column: 1/-1;
		}
		.option-panel :global(thead) {
			position: absolute;
			clip-path: inset(50%);
			width: 1px;
			height: 1px;
			overflow: hidden;
		}
		.option-panel :global(tbody) {
			display: block;
		}
		.option-panel :global(tr) {
			display: grid;
			grid-template-columns: repeat(6, minmax(0, 1fr));
			padding: 12px 15px;
			gap: 10px 6px;
		}
		.option-panel :global(td) {
			padding: 0;
			display: flex;
			height: auto;
			flex-direction: column;
			align-items: flex-start;
			justify-content: center;
			grid-column: span 3;
		}
		.option-panel :global(td[data-label]) {
			align-items: flex-start;
			grid-column: span 2;
		}
		.option-panel :global(td[data-label]:before) {
			content: attr(data-label);
			font-size: 12px;
			color: var(--soft);
		}
		.option-panel :global(td:nth-child(2)) {
			align-items: flex-end;
		}
		.option-panel :global(td:last-child) {
			grid-column: 5/-1;
			align-items: flex-end;
		}
		.option-panel :global(td:last-child strong) {
			color: var(--ice);
		}
		.score-sidebar {
			display: contents;
		}
		.score-sidebar :global([data-slot='card']:first-child) {
			order: -1;
		}
	}
</style>
