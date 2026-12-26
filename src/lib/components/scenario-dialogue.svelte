<script lang="ts">
	import { catalogAsset } from '#lib/catalog-asset.ts';
	import GitBranchIcon from '@lucide/svelte/icons/git-branch';
	import Repeat2Icon from '@lucide/svelte/icons/repeat-2';
	import * as Avatar from '#lib/components/ui/avatar/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { cn } from '#lib/utils.ts';
	import { scenarioScriptText, scriptPortrait, scriptSpeakerName } from '#lib/scenario-script.js';
	import type { DialogueLine } from '#lib/scenario-script-types.ts';

	let {
		lines,
		speakers,
		playerName,
		language,
		sceneId
	}: {
		lines: DialogueLine[];
		speakers: Record<string, number>;
		playerName: string;
		language: 'en' | 'ko';
		sceneId: string;
	} = $props();
</script>

{#snippet dialogue(entries: DialogueLine[], prefix: string, depth = 0)}
	<ol class="dialogue-list">
		{#each entries as line, lineIndex (`${prefix}-${line.id}-${lineIndex}`)}
			{const speaker = $derived(scriptSpeakerName(line, playerName, language))}
			{const portraitId = $derived(scriptPortrait(line, speakers))}
			<li class="dialogue-entry">
				{#if line.speaker}
					<div class="spoken-line">
						<Avatar.Root class="portrait">
							{#if portraitId !== undefined}
								<Avatar.Image src={catalogAsset(`npc/${portraitId}.png`)} alt="" loading="lazy" />
							{/if}
							<Avatar.Fallback class="bg-transparent text-white">{speaker.slice(0, 2).toUpperCase()}</Avatar.Fallback>
						</Avatar.Root>
						<div class="spoken-copy">
							<p class="speaker-name">{speaker}</p>
							<p class="dialogue-text">{scenarioScriptText(line.text, playerName)}</p>
						</div>
					</div>
				{:else}
					<p class="narration">{scenarioScriptText(line.text, playerName)}</p>
				{/if}

				{#if line.choices?.length}
					<div class={cn('choices', depth >= 2 && 'deep-branch')}>
						<p class="choice-label">
							<GitBranchIcon aria-hidden="true" />
							{line.choices.length === 1 ? 'Your response' : `${line.choices.length} possible responses`}
						</p>
						<ol class="choice-list">
							{#each line.choices as choice, choiceIndex (`${line.id}-${choice.goto}-${choiceIndex}`)}
								<li class="choice-branch">
									<div class="choice-heading">
										<Badge variant="outline">Choice {choiceIndex + 1}</Badge>
									</div>
									<p class="choice-text">{scenarioScriptText(choice.text, playerName)}</p>
									{#if choice.lines?.length}
										{@render dialogue(choice.lines, `${prefix}-${lineIndex}-choice-${choiceIndex}`, depth + 1)}
									{:else}
										<p class="repeated-dialogue">
											<Repeat2Icon aria-hidden="true" /> This response returns to an existing dialogue branch.
										</p>
									{/if}
								</li>
							{/each}
						</ol>
					</div>
				{/if}
			</li>
		{/each}
	</ol>
{/snippet}

<div lang={language}>
	{@render dialogue(lines, sceneId)}
</div>

<style>
	.dialogue-list { display:flex; flex-direction:column; gap:23px; }
	.dialogue-entry,.spoken-copy { min-width:0; }
	.spoken-line { display:flex; align-items:flex-start; gap:14px; }
	.spoken-line :global(.portrait) { width:50px; height:50px; border:2px solid #a69cda; background:linear-gradient(135deg,#776795,#444476); }
	.speaker-name { margin-bottom:4px; font-size:16px; font-weight:700; color:var(--lit); }
	.dialogue-text,.choice-text,.narration { white-space:pre-line; overflow-wrap:anywhere; font-size:17px; line-height:1.66; max-width:65ch; text-wrap:pretty; }
	.narration { padding:5px 0 5px 15px; border-left:2px solid var(--control); color:var(--soft); font:italic 500 21px/1.4 var(--font-italic); }
	.choices { margin:19px 0 0 64px; }
	.choices.deep-branch { margin-left:0; }
	.choice-label,.repeated-dialogue { display:flex; align-items:center; gap:8px; color:var(--soft); font-size:13px; line-height:1.55; }
	.choice-label { margin-bottom:11px; font-weight:600; }
	.choice-label :global(svg),.repeated-dialogue :global(svg) { width:16px; height:16px; flex-shrink:0; }
	.choice-list { display:flex; flex-direction:column; gap:16px; }
	.choice-branch { padding:15px 17px; border-left:2px solid var(--lit); border-radius:0 12px 12px 0; background:linear-gradient(110deg,var(--tint),var(--ui)); }
	.deep-branch .choice-branch { padding:10px 0 10px 12px; background:none; border-left-color:var(--control); }
	.choice-heading { display:flex; white-space:nowrap; }
	.choice-text { margin:7px 0 16px; font-weight:550; }
	@container(max-width:620px) {
		.dialogue-list { gap:17px; }
		.spoken-line { gap:10px; }
		.spoken-line :global(.portrait) { width:39px; height:39px; font-size:13px; }
		.speaker-name { font-size:14px; }
		.choices { margin-left:0; }
		.choice-branch { padding:12px 9px; }
		.dialogue-text,.choice-text { font-size:15px; }
		.narration { font-size:18px; }
	}
</style>
