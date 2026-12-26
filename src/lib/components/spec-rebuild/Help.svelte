<script lang="ts">
  import * as Tooltip from "#lib/components/ui/tooltip/index.ts";
  let { text }: { text: string } = $props();
</script>

<Tooltip.Root>
  <Tooltip.Trigger class="spec-help" aria-label={text}>?</Tooltip.Trigger><Tooltip.Content>
    <p class="max-w-72 text-xs leading-relaxed">{text}</p>
  </Tooltip.Content>
</Tooltip.Root>

<style>
  :global(.spec-help) {
    display: inline-grid;
    place-items: center;
    width: 19px;
    height: 19px;
    border-radius: 50%;
    font:
      700 12px "DM Sans Variable",
      sans-serif;
    background: var(--shade);
    color: var(--lit);
    margin-left: 5px;
    vertical-align: middle;
    cursor: help;
  }
</style>
