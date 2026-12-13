<!--
  Highlight color: preset swatches, a hex field and R, G, B fields kept in sync. Each valid edit is applied at once;
  an invalid one shows an error and keeps the previous color.
  Props: current: string ('#RRGGBB'), onchange: (hex: string) => void
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { blue, formatHex, fromRgb, green, parseComponent, parseHex, red } from '../../domain/colors';
  import LogLabel from '../common/LogLabel.svelte';
  import MonoText from '../common/MonoText.svelte';

  let { current, onchange }: { current: string; onchange: (hex: string) => void } = $props();

  const PRESETS = ['#378ADD', '#1D9E75', '#D85A30', '#D4537E', '#7F77DD', '#BA7517', '#E24B4A', '#888780'];

  let hex = $state('');
  let r = $state('');
  let g = $state('');
  let b = $state('');
  let hexError = $state(false);
  let rgbError = $state(false);

  const currentRgb = $derived(parseHex(current) ?? 0);

  // Resyncs the fields when the stored color changes, leaving a hex field that already shows it alone.
  $effect(() => {
    const rgb = currentRgb;
    untrack(() => {
      if (parseHex(hex) !== rgb) hex = formatHex(rgb);
      r = String(red(rgb));
      g = String(green(rgb));
      b = String(blue(rgb));
      hexError = false;
      rgbError = false;
    });
  });

  function apply(rgb: number) {
    if (rgb !== currentRgb) onchange(formatHex(rgb));
  }

  function onhex(text: string) {
    hex = text.slice(0, 7);
    const rgb = parseHex(hex);
    hexError = rgb === null;
    if (rgb !== null) apply(rgb);
  }

  function onrgb(index: 0 | 1 | 2, text: string) {
    const digits = text.replace(/\D/g, '').slice(0, 3);
    if (index === 0) r = digits;
    else if (index === 1) g = digits;
    else b = digits;
    const [rr, gg, bb] = [r, g, b].map(parseComponent);
    const rgb = rr === null || gg === null || bb === null ? null : fromRgb(rr, gg, bb);
    rgbError = rgb === null;
    if (rgb !== null) apply(rgb);
  }

  const channels = $derived([
    { label: 'R', value: r },
    { label: 'G', value: g },
    { label: 'B', value: b },
  ]);
</script>

<div class="editor">
  <div class="head">
    <span>Highlight color</span>
    <MonoText text={formatHex(currentRgb)} color="var(--accent)" />
  </div>
  <div class="swatches">
    {#each PRESETS as preset (preset)}
      <button
        type="button"
        class="swatch"
        class:selected={parseHex(preset) === currentRgb}
        style:background={preset}
        aria-label="Use {preset}"
        aria-pressed={parseHex(preset) === currentRgb}
        onclick={() => apply(parseHex(preset)!)}
      ></button>
    {/each}
  </div>
  <div class="field">
    <LogLabel text="Hex" />
    <input class="text-input mono" class:invalid={hexError} value={hex} oninput={(e) => onhex(e.currentTarget.value)} maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Hex color" />
    {#if hexError}<span class="error">Use #RRGGBB</span>{/if}
  </div>
  <div class="channels">
    {#each channels as c, i (c.label)}
      <div class="field">
        <LogLabel text={c.label} />
        <input class="text-input mono" class:invalid={rgbError && parseComponent(c.value) === null} inputmode="numeric" value={c.value} oninput={(e) => onrgb(i as 0 | 1 | 2, e.currentTarget.value)} autocomplete="off" aria-label="{c.label} 0 to 255" />
      </div>
    {/each}
  </div>
  {#if rgbError}<span class="error">Each value must be 0–255</span>{/if}
</div>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 10px 16px 14px;
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .swatch {
    position: relative;
    width: 34px;
    height: 34px;
    border-radius: var(--radius);
    border: 2px solid transparent;
  }
  .swatch::after {
    content: '';
    position: absolute;
    inset: -5px;
  }
  .swatch.selected {
    border-color: var(--on-surface);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .channels {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .invalid {
    border-color: var(--error);
  }
  .error {
    font-size: 12px;
    color: var(--error);
  }
</style>
