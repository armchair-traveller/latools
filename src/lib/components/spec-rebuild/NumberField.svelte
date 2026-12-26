<script lang="ts">
  let {
    label,
    value = $bindable(0),
    step = "any",
    min,
    max,
    hint,
    compact = false,
  }: {
    label: string;
    value?: number;
    step?: number | string;
    min?: number;
    max?: number;
    hint?: string;
    compact?: boolean;
  } = $props();
</script>

<label class={['spec-number', { compact }]} title={hint}>
  <span>{label}</span>
  <input
    type="number"
    {step}
    {min}
    {max}
    value={value ? Number(value.toFixed(6)) : ""}
    placeholder="0"
    oninput={(e) =>
      (value = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, Number(e.currentTarget.value) || 0)))}
  />
</label>

<style>
  label {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(98px, 39%);
    gap: 10px;
    align-items: center;
    font-size: 14px;
    color: var(--soft);
    padding-block: 5px;
  }
  .compact {
    padding-block: 3px;
  }
</style>
