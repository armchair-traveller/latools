<script lang="ts">
	import { resolve } from '$app/paths';
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		categories,
		getCategory,
		tools,
		toolByKey,
		toolSuffix,
		type Tool
	} from '#lib/tool-navigation.ts';
	import { library, savePreferences } from '#lib/library.svelte.ts';
	import ToolArt from '#lib/components/tool-art.svelte';
	import Favorite from '#lib/components/favorite.svelte';
	import Search from '@lucide/svelte/icons/search';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import List from '@lucide/svelte/icons/list';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import { Button } from '#lib/components/ui/button/index.ts';

	let view = $derived(page.url.searchParams.get('view') ?? '');
	let category = $derived(getCategory(view));
	let filtered = $derived(category || view === 'recent' || view === 'favorites');
	let title = $derived(
		category?.label ??
			(view === 'recent' ? 'Recent' : view === 'favorites' ? 'Favorites' : 'Tool Library')
	);
	let recent = $derived(
		library.recent.flatMap((a) => {
			const tool = toolByKey(a.key);
			if (!tool) return [];
			return [{ tool, s: a.summary }];
		})
	);
	let visible = $derived.by((): Tool[] => {
		if (view === 'recent') return recent.map((a) => a.tool);
		if (view === 'favorites') return library.favorites.map(toolByKey).filter((v): v is Tool => !!v);
		return category ? tools.filter((t) => t.category === category?.id) : [...tools];
	});
	function setGrid(value: boolean) {
		library.grid = value;
		savePreferences();
	}
	async function moveFavorite(i: number, dir: number) {
		const keys = [...library.favorites];
		const [key] = keys.splice(i, 1);
		keys.splice(i + dir, 0, key);
		library.favorites = keys;
		savePreferences();
		await tick();
		const controls = document.getElementById('sort-' + key)?.querySelectorAll('button');
		const target = controls?.[dir > 0 ? 1 : 0];
		if (target?.disabled) controls?.[dir > 0 ? 0 : 1].focus();
		else target?.focus();
	}
	const description =
		'English tools for Global LaTale. Compare dungeon earnings, plan equipment and builds, track inventory rewards, and follow quests in English and Korean.';
</script>

<svelte:head>
	<title>{title} · LaTale Tools</title>
	<meta name="description" content={description} />
	<meta property="og:title" content="LaTale Tools · Tool Library" />
	<meta property="og:description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:image" content={page.url.origin + '/art/starfall.webp'} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="LaTale Tools" />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={page.url.origin + '/art/starfall.webp'} />
</svelte:head>

<div class={['library', { category: !!category }]}>
	<header
		class="banner"
		style:--picture={category
			? 'url(/art/' +
				(category.id === 'quests'
					? 'Door_of_Dreams'
					: category.id === 'character'
						? 'moon17'
						: 'moon18') +
				'.jpg)'
			: undefined}
	>
		<p class="eyeline">
			<span aria-hidden="true">✦</span>
			{#if filtered}<a href={resolve('/')}>Tool Library</a> / {tools.length} tools{:else}Global
				LaTale <i class="sheen" aria-hidden="true"></i>{/if}
		</p>
		<h1>{title}<span class="sparks" aria-hidden="true">✦</span></h1>
		<button class="searchbox" onclick={() => (library.dialog = 'search')} aria-haspopup="dialog">
			<Search size={22} />Search tools and guides… <kbd>Ctrl K</kbd>
		</button>
	</header>

	<div class="catalog">
		{#if !filtered && recent.length}
			<section aria-labelledby="resume">
				<div class="section-title">
					<h2 id="resume">Continue <i class="sheen" aria-hidden="true"></i></h2>
					<a href={resolve('/?view=recent')}>View recent <ChevronRight size={15} /></a>
				</div>
				<div class="recent">
					{#each recent.slice(0, 3) as { tool, s } (tool.key)}
						{const guide = $derived(tool.category === 'quests')}
						<a
							class={['pick', { guide, dungeon: tool.key === 'dungeon' }]}
							href={resolve(tool.href) + toolSuffix(tool, s?.href)}
						>
							<b>{tool.label}</b>
							{#if s}
								<strong>
									{s.title}{#if s.unit}<em> {s.unit}</em>{/if}
								</strong>
								{#if s.progress != null}<progress value={s.progress} max="100" aria-label={s.detail}
									></progress>{:else}<small>{s.detail}</small>{/if}
							{:else}<strong class="simple">{tool.description}</strong>{/if}
							{#if tool.key === 'dungeon'}<img src="/art/nus.png" class="pet" alt="" />
							{:else if guide && s?.image}<img src={s.image} class="actor" alt="" />
							{:else if tool.key === 'inventory-expansion'}<img
									src="/npc/1373.png"
									class="sprout"
									alt=""
								/>
							{:else}<div class="fallback"><ToolArt {tool} size="100%" /></div>{/if}
						</a>
					{/each}
				</div>
			</section>
		{/if}
		<section aria-labelledby="library-heading">
			<div class="section-title shelf">
				<h2 id="library-heading">
					{filtered ? 'Tools' : 'All tools'}<span class="count">{visible.length}</span>
				</h2>
				<div class="filters">
					<label>
						<select
							aria-label="Browse tools"
							value={filtered ? view : ''}
							onchange={(e) =>
								goto(resolve(e.currentTarget.value ? `/?view=${e.currentTarget.value}` : '/'))}
						>
							<option value="">All categories</option>
							<option value="favorites">Favorites</option><option value="recent">Recent</option>
							{#each categories as cat (cat.id)}<option value={cat.id}>{cat.label}</option>{/each}
						</select><ChevronDown size={15} />
					</label>
					<div class="switcher" role="group" aria-label="Library view">
						<button
							aria-pressed={!library.grid}
							aria-label="List view"
							onclick={() => setGrid(false)}
						>
							<List size={19} />
						</button>
						<button
							aria-pressed={library.grid}
							aria-label="Grid view"
							onclick={() => setGrid(true)}
						>
							<LayoutGrid size={17} />
						</button>
					</div>
				</div>
			</div>
			{#if view === 'favorites' && visible.length > 1}<p class="how">
					Use the arrows to reorder your sidebar.
				</p>{/if}
			<div class={['tools', { tiles: library.grid, sorted: view === 'favorites' }]}>
				{#each visible as tool, i (tool.key)}
					{const s = $derived(recent.find((a) => a.tool === tool)?.s)}
					<div class="entry">
						<a
							href={resolve(tool.href) + toolSuffix(tool, view === 'recent' ? s?.href : undefined)}
						>
							<ToolArt {tool} /><span>
								<b>{tool.label}</b><small>
									{view === 'recent' && s
										? s.progress != null
											? s.detail
											: [s.unit ? s.title + ' ' + s.unit : s.title, s.detail]
													.filter(Boolean)
													.join(' · ')
										: tool.description}
								</small>
							</span>
						</a>
						{#if view === 'favorites' && visible.length > 1}
							<div class="sort" id={'sort-' + tool.key}>
								<button
									disabled={!i}
									aria-label={'Move ' + tool.label + ' up'}
									onclick={() => moveFavorite(i, -1)}
								>
									↑
								</button>
								<button
									disabled={i === visible.length - 1}
									aria-label={'Move ' + tool.label + ' down'}
									onclick={() => moveFavorite(i, 1)}
								>
									↓
								</button>
							</div>
						{/if}
						<Favorite {tool} />
					</div>
				{/each}
			</div>
			{#if !visible.length && library.ready}
				<div class="empty">
					<img src="/art/priring.png" alt="" />
					<h3>
						{view === 'favorites'
							? 'Your favorite tools go here'
							: library.history
								? 'No recent tools yet'
								: 'History is off'}
					</h3>
					<p>
						{view === 'favorites'
							? 'Star a tool to pin it to the sidebar.'
							: library.history
								? 'Open a tool to pick up where you left off.'
								: 'You can enable recent tools in Settings.'}
					</p>
					<Button href={resolve('/')}>Browse the library</Button>
				</div>
			{/if}
		</section>
	</div>
</div>

<style>
	.library {
		max-width: 1640px;
		margin: auto;
	}
	.banner {
		padding: 49px var(--g) 0;
		height: 275px;
		background:
			linear-gradient(
				0deg,
				var(--bg),
				color-mix(in srgb, var(--bg) 50%, transparent) 12%,
				transparent 31%
			),
			linear-gradient(90deg, #14162f 0% 16%, #141732e0 25%, #13142c22 65%, transparent 80%),
			var(--picture, url(/art/starfall.webp)) right top/83% auto no-repeat,
			#151832;
		color: white;
	}
	.category .banner {
		height: 223px;
		padding-top: 33px;
		background-size:
			auto,
			auto,
			74% auto;
		background-position:
			center,
			center,
			right 22%;
		background-image:
			linear-gradient(0deg, var(--bg), transparent 34%),
			linear-gradient(90deg, #151832 28%, #151832df 40%, transparent 84%), var(--picture);
	}
	h1 {
		font: 630 67px/1.08 var(--font-display);
		letter-spacing: -0.05em;
		margin: 8px 0 23px;
		text-shadow: 0 2px 12px #0e1320a1;
	}
	.category h1 {
		font-size: 52px;
		margin: 6px 0 18px;
	}
	.eyeline {
		line-height: 1.4;
		display: flex;
		align-items: center;
		gap: 10px;
		color: #ffda8d;
		letter-spacing: 0.16em;
	}
	.eyeline a:hover {
		text-decoration: underline;
	}
	.eyeline span {
		font-size: 16px;
		line-height: 1;
	}
	.eyeline .sheen {
		color: inherit;
	}
	.sparks {
		font: 26px/1 serif;
		position: relative;
		color: #ffda8d;
		display: inline-block;
		vertical-align: middle;
		margin-left: 14px;
	}
	.sparks:before,
	.sparks:after {
		content: '✦';
		position: absolute;
		left: 20px;
		top: -6px;
		font-size: 12px;
	}
	.sparks:after {
		top: 21px;
		font-size: 9px;
	}
	.searchbox {
		display: flex;
		align-items: center;
		gap: 12px;
		width: min(450px, 100%);
		height: 52px;
		border-radius: 15px;
		padding: 0 15px 0 18px;
		background: #1c2039ef;
		border: 1px solid #62648a;
		color: #c5cce9;
		font-size: 16px;
		box-shadow:
			0 5px 16px #03061924,
			inset 0 1px #d0d7ff0a;
		transition:
			background 0.18s,
			border 0.18s;
	}
	.searchbox:hover {
		border-color: #cab3ff;
		background: #242846;
	}
	.searchbox kbd {
		font:
			600 12px 'DM Sans Variable',
			sans-serif;
		margin-left: auto;
		color: #c5cce9;
		border-color: #545776;
		background: #ffffff08;
		padding: 3px 9px;
	}
	.catalog {
		padding: 0 var(--g) 32px;
		margin-top: -7px;
	}
	section + section {
		margin-top: 30px;
	}
	.section-title,
	.section-title a,
	h2,
	.filters,
	.switcher,
	.entry,
	.entry a,
	.sort {
		display: flex;
		align-items: center;
	}
	.section-title {
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 15px;
	}
	.section-title a {
		gap: 6px;
		color: var(--lit);
		font-size: 14px;
	}
	.section-title a:hover {
		text-decoration: underline;
	}
	h2 {
		font-size: 22px;
		font-weight: 710;
		gap: 14px;
		letter-spacing: -0.035em;
	}
	.shelf {
		margin-bottom: 10px;
	}
	.recent {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 18px;
	}
	.pick {
		position: relative;
		min-height: 143px;
		border: 1px solid #414b70;
		border-radius: 17px;
		overflow: hidden;
		background:
			radial-gradient(ellipse at 87% 50%, #6d657556, transparent 60%),
			linear-gradient(120deg, #212946, #243751);
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		padding: 17px 21px;
		color: white;
		isolation: isolate;
		transition:
			transform 0.18s,
			border 0.18s;
	}
	.pick.guide {
		background:
			linear-gradient(90deg, #142839 6%, #12283ad4 55%, #1e324b33 87%),
			url(/art/Door_of_Dreams.jpg) right top/185% auto;
		border-color: #355969;
	}
	.pick.dungeon {
		border-color: #554787;
		background:
			linear-gradient(90deg, #30264e 0%, #2b2547e6 37%, #35275450 95%),
			linear-gradient(0deg, #34236475, #5338a450),
			url(/art/bg_map4.jpg) 68% 13%/248% auto;
	}
	.pick:hover {
		border-color: #a191d4;
		transform: translateY(-2px);
	}
	.pick b {
		font-weight: 650;
		color: #e1e4ff;
		text-shadow: 0 1px 4px #171431;
	}
	.pick strong {
		font-size: 31px;
		letter-spacing: -0.045em;
		line-height: 1.1;
		margin: 13px 0 6px;
		font-weight: 730;
		max-width: 76%;
		overflow-wrap: anywhere;
	}
	.pick em {
		font:
			550 17px 'DM Sans Variable',
			sans-serif;
		letter-spacing: -0.02em;
		color: #dad9f4;
	}
	.pick.guide strong {
		font: 600 31px/1.06 var(--font-display);
	}
	.pick strong.simple {
		font: 600 21px/1.15 var(--font-display);
		letter-spacing: -0.015em;
		max-width: 65%;
	}
	.pick small {
		color: #cbd2ef;
		max-width: 78%;
		text-shadow: 0 1px 3px #171431;
	}
	.pick img,
	.fallback {
		position: absolute;
		z-index: -1;
		filter: drop-shadow(0 4px 13px #110f3c55);
		width: 30%;
		right: 5%;
		bottom: 9%;
		transition: transform 0.25s;
	}
	.pick:hover img,
	.pick:hover .fallback {
		transform: translateY(-3px) rotate(3deg);
	}
	.pick .pet {
		width: 41%;
		bottom: -16px;
		right: -6px;
	}
	.pick .actor {
		width: 31%;
		bottom: -5px;
	}
	.pick progress {
		width: 54%;
		height: 6px;
		border: none;
		border-radius: 6px;
		overflow: hidden;
		margin-top: 7px;
		background: #535771;
		accent-color: #7de4c4;
	}
	progress::-webkit-progress-bar {
		background: #535771;
	}
	progress::-webkit-progress-value {
		background: #7de4c4;
	}
	progress::-moz-progress-bar {
		background: #7de4c4;
	}
	.count {
		font-size: 14px;
		padding: 3px 8px;
		border-radius: 7px;
		letter-spacing: 0;
		color: var(--lit);
		background: var(--tint);
	}
	label {
		display: flex;
		align-items: center;
		position: relative;
	}
	select {
		appearance: none;
		field-sizing: content;
		max-width: 157px;
		height: 37px;
		border-radius: 9px;
		border: 1px solid var(--control);
		background: var(--ui);
		color: var(--ink);
		padding: 0 32px 0 13px;
		font-size: 14px;
		font-weight: 530;
	}
	select:hover {
		border-color: var(--lit);
	}
	label :global(svg) {
		position: absolute;
		right: 10px;
		pointer-events: none;
	}
	.filters {
		gap: 16px;
	}
	.switcher {
		gap: 3px;
		position: relative;
		padding-left: 16px;
	}
	.switcher:before {
		content: '';
		position: absolute;
		left: 0;
		height: 18px;
		width: 1px;
		background: var(--control);
	}
	.switcher button,
	.sort button {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 8px;
		color: var(--muted);
	}
	.switcher button[aria-pressed='true'] {
		background: var(--shade);
		color: var(--lit);
	}
	.switcher button:hover,
	.sort button:not(:disabled):hover {
		color: var(--ink);
		background: var(--hover);
	}
	.tools {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		column-gap: 44px;
	}
	.entry {
		gap: 6px;
		border-top: 1px solid var(--line);
		position: relative;
	}
	.entry:hover {
		background: linear-gradient(90deg, transparent, var(--hover) 52%, transparent);
	}
	.entry a {
		min-height: 77px;
		flex: 1;
		gap: 18px;
		padding: 9px 0 9px 5px;
		font-size: 52px;
		border-radius: 9px;
		min-width: 0;
	}
	.entry :global(.treasure) {
		transition: transform 0.2s;
	}
	.entry a:hover :global(.treasure) {
		transform: translateY(-2px) rotate(-6deg);
	}
	.entry a:hover b {
		color: var(--lit);
	}
	.entry a span {
		font-size: 17px;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}
	.entry b {
		font-weight: 660;
	}
	.entry small {
		display: block;
		font-size: 14px;
		color: var(--soft);
		font-weight: 470;
		margin-top: 3px;
		letter-spacing: -0.01em;
	}
	@media (min-width: 761px) {
		.tools.tiles {
			grid-template-columns: repeat(auto-fit, minmax(min(224px, 100%), 1fr));
			gap: 14px;
		}
		.tiles .entry {
			border: 1px solid var(--panel-stroke);
			border-radius: 14px;
			background: var(--ui);
			align-items: flex-start;
			padding: 6px;
		}
		.tiles .entry a {
			flex-direction: column;
			align-items: flex-start;
			padding: 11px 8px 16px;
			gap: 12px;
		}
		.tiles .entry:hover {
			border-color: var(--lit);
		}
		.tiles .entry > :global(button) {
			position: absolute;
			right: 6px;
			top: 6px;
		}
		.tiles .sort {
			position: absolute;
			top: 9px;
			right: 53px;
		}
	}
	.sort button {
		border: 1px solid var(--control);
	}
	.sort {
		gap: 4px;
	}
	.sort button:disabled {
		opacity: 0.3;
	}
	.how,
	.empty p {
		color: var(--soft);
		font-size: 14px;
		margin-bottom: 14px;
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		text-align: center;
		padding: 42px 12px;
	}
	.empty img {
		width: 78px;
	}
	@media (max-width: 1340px) {
		.pick {
			padding: 15px;
			min-height: 132px;
		}
		.pick b {
			font-size: 15px;
		}
		.pick strong,
		.pick.guide strong {
			font-size: 27px;
		}
		.pick em {
			font-size: 15px;
		}
		.tools {
			column-gap: 26px;
		}
		.entry small {
			font-size: 13px;
		}
		.entry a {
			gap: 14px;
		}
	}
	@media (max-height: 850px) and (min-width: 761px) {
		.banner {
			height: 221px;
			padding-top: 30px;
		}
		h1 {
			font-size: 56px;
			margin-bottom: 16px;
		}
		.searchbox {
			height: 46px;
			width: 400px;
		}
		.section-title {
			margin-bottom: 10px;
		}
		.pick {
			min-height: 118px;
		}
		.pick strong {
			margin: 8px 0 5px;
		}
		section + section {
			margin-top: 21px;
		}
		.entry a {
			min-height: 67px;
			gap: 14px;
			font-size: 45px;
		}
		.entry a span {
			font-size: 16px;
		}
		.entry small {
			margin-top: 2px;
		}
	}
	@media (min-width: 761px) and (max-width: 960px) {
		.banner {
			height: 222px;
			padding-top: 37px;
			background-size:
				auto,
				auto,
				92% auto;
		}
		h1 {
			font-size: 49px;
		}
		.searchbox {
			width: 340px;
		}
		.entry a {
			font-size: 42px;
		}
		.recent {
			gap: 10px;
		}
		.pick b {
			font-size: 14px;
		}
		.pick strong,
		.pick.guide strong {
			font-size: 23px;
		}
		.pick small {
			font-size: 13px;
		}
		.tools {
			column-gap: 18px;
		}
		.entry a span {
			font-size: 16px;
		}
	}
	@media (max-width: 760px) {
		.banner,
		.category .banner {
			height: 210px;
			padding-top: 38px;
			background-image:
				linear-gradient(0deg, var(--bg) 17%, transparent 56%),
				linear-gradient(90deg, #171730 0%, #171730b0 32%, transparent 62%),
				var(--picture, url(/art/starfall.webp));
			background-size:
				auto,
				auto,
				135% auto;
			background-position:
				center,
				center,
				51% 0%;
		}
		.category .banner {
			background-position:
				center,
				center,
				left 64px top 6%;
		}
		.eyeline {
			font-size: 11px;
			gap: 6px;
		}
		.eyeline .sheen,
		.sparks,
		.searchbox kbd {
			display: none;
		}
		h1,
		.category h1 {
			font-size: clamp(32px, 9.65vw, 44px);
			margin: 5px 0 39px;
		}
		.searchbox {
			height: 45px;
			font-size: 15px;
			border-radius: 12px;
			gap: 10px;
			padding-inline: 14px;
			border-color: #68688e;
		}
		.catalog {
			margin-top: -2px;
		}
		.section-title {
			margin-bottom: 11px;
		}
		.section-title a {
			font-size: 13px;
			gap: 3px;
		}
		h2 {
			font-size: 20px;
			gap: 10px;
		}
		.count {
			font-size: 13px;
		}
		.recent {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
		}
		.pick:nth-child(n + 3) {
			display: none;
		}
		.pick {
			min-height: 124px;
			border-radius: 13px;
			padding: 11px;
			justify-content: flex-start;
		}
		.pick b {
			font-size: 14px;
			font-weight: 680;
		}
		.pick strong,
		.pick.guide strong {
			font-size: 23px;
			max-width: 100%;
			margin: 10px 0 8px;
		}
		.pick.guide strong {
			font-size: 20px;
			line-height: 1;
		}
		.pick em {
			font-size: 13px;
		}
		.pick small {
			font-size: 12px;
			margin-top: auto;
			color: white;
			max-width: none;
		}
		.pick.dungeon {
			background-size:
				auto,
				auto,
				337% auto;
		}
		.pick .pet {
			width: 36%;
			bottom: -4px;
			right: -6px;
		}
		.pick .actor,
		.pick .sprout,
		.fallback {
			width: 31%;
			bottom: 2px;
			right: 1px;
			mask-image: linear-gradient(black 42%, transparent);
		}
		.pick:after {
			content: '';
			position: absolute;
			inset: 0;
			z-index: -1;
			background: linear-gradient(0deg, #1314359c, transparent 45%);
		}
		.pick.dungeon:after {
			right: 20%;
		}
		.pick strong.simple {
			font-size: 18px;
		}
		section + section {
			margin-top: 22px;
		}
		.shelf {
			margin-bottom: 7px;
		}
		.switcher {
			display: none;
		}
		select {
			height: 35px;
			font-size: 13px;
			padding-left: 10px;
			max-width: 146px;
		}
		.tools {
			display: block;
		}
		.entry a {
			min-height: 69px;
			padding-inline: 0;
			gap: 13px;
			font-size: 42px;
		}
		.entry a span {
			font-size: 16px;
		}
		.entry small {
			margin-top: 1px;
		}
		.sorted .entry a {
			font-size: 32px;
			gap: 8px;
		}
		.sorted .entry small {
			display: none;
		}
	}
	@media (max-width: 360px) {
		.banner h1 {
			margin-bottom: 44px;
		}
		.entry a {
			font-size: 36px;
			gap: 8px;
		}
		.entry small {
			font-size: 12px;
		}
		.pick {
			padding: 9px;
		}
		.pick b {
			font-size: 13px;
		}
		.pick small {
			font-size: 11px;
		}
		.pick strong {
			font-size: 20px;
		}
	}
	@media (min-width: 520px) and (max-width: 760px) {
		.banner {
			background-size:
				auto,
				auto,
				114% auto;
			background-position:
				center,
				center,
				right 14%;
		}
		.pick .actor {
			width: 24%;
		}
	}
</style>
