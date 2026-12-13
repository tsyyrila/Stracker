<!--
  Mono numeric input with optional - / + step buttons. Keeps its own text while focused, so store updates never
  overwrite typing. Emits onchange(text) on blur/Enter and on every step press; the parent parses the text.
  onchange may return false to reject the text: the field then shows `value` again. A pending edit is also committed
  when the field is destroyed or the page is hidden, since iOS does not blur a field in those cases.
  Props: value: string (display text), onchange: (text: string) => void | boolean, oninput?: (text: string) => void
         (every keystroke), step?: number (shows - / + buttons,
         in display units), min?: number, decimals?: number (2, max decimals when stepping), placeholder?: string,
         label?: string (aria-label), inputmode?: 'decimal' | 'numeric' ('decimal'), class?: string
-->
<script lang="ts">
  import { flushOnHide } from './flushOnHide.svelte';
  import Icon from './Icon.svelte';

  let {
    value, onchange, oninput, step, min, decimals = 2, placeholder = '', label, inputmode = 'decimal', class: cls = '',
  }: {
    value: string;
    onchange: (text: string) => void | boolean;
    oninput?: (text: string) => void;
    step?: number;
    min?: number;
    decimals?: number;
    placeholder?: string;
    label?: string;
    inputmode?: 'decimal' | 'numeric';
    class?: string;
  } = $props();

  let local = $state('');
  let focused = false;

  $effect(() => {
    const v = value;
    if (!focused) local = v;
  });

  function commit() {
    if (local === value) return;
    if (onchange(local) === false) local = value;
  }

  flushOnHide(() => {
    if (local !== value) onchange(local);
  });

  function bump(dir: 1 | -1) {
    const current = Number.parseFloat(local.replace(',', '.'));
    let next = (Number.isFinite(current) ? current : 0) + dir * (step ?? 0);
    if (min !== undefined) next = Math.max(min, next);
    local = String(Number(next.toFixed(decimals)));
    onchange(local);
  }
</script>

<div class="field {cls}">
  {#if step}
    <button type="button" class="step" aria-label="Decrease" tabindex="-1" onclick={() => bump(-1)}><Icon name="minus" size={18} /></button>
  {/if}
  <input
    class="mono"
    type="text"
    {inputmode}
    {placeholder}
    aria-label={label}
    autocomplete="off"
    enterkeyhint="done"
    bind:value={local}
    oninput={(e) => oninput?.(e.currentTarget.value)}
    onfocus={(e) => { focused = true; e.currentTarget.select(); }}
    onblur={() => { focused = false; commit(); }}
    onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
  />
  {#if step}
    <button type="button" class="step" aria-label="Increase" tabindex="-1" onclick={() => bump(1)}><Icon name="plus" size={18} /></button>
  {/if}
</div>

<style>
  .field {
    display: flex;
    align-items: center;
    min-width: 0;
    height: var(--touch);
    border: 1px solid var(--outline-variant);
    border-radius: var(--radius);
    background: var(--surface-variant);
  }
  .field:focus-within {
    border-color: var(--accent);
  }
  input {
    flex: 1;
    min-width: 0;
    width: 100%;
    height: 100%;
    padding: 0 4px;
    background: transparent;
    border: 0;
    outline: none;
    text-align: center;
  }
  input::placeholder {
    color: var(--on-surface-faint);
  }
  .step {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--touch);
    height: 100%;
    color: var(--on-surface-variant);
  }
  .step:active {
    color: var(--accent);
  }
</style>
