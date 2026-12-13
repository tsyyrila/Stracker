<!--
  Sheet with a search field over a list; tapping an item calls onpick(id). Search matches label and sublabel.
  Props: open: boolean, title: string, items: { id: number; label: string; sublabel?: string }[],
         onpick: (id: number) => void, onclose: () => void, placeholder?: string ('Search'),
         header?: Snippet (shown above the search field, e.g. chips that narrow items)
-->
<script lang="ts" module>
  export interface PickerItem {
    id: number;
    label: string;
    sublabel?: string;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import EmptyState from './EmptyState.svelte';
  import Icon from './Icon.svelte';
  import LogRow from './LogRow.svelte';
  import Sheet from './Sheet.svelte';

  let { open, title, items, onpick, onclose, placeholder = 'Search', header }: {
    open: boolean;
    title: string;
    items: PickerItem[];
    onpick: (id: number) => void;
    onclose: () => void;
    placeholder?: string;
    header?: Snippet;
  } = $props();

  let query = $state('');
  $effect(() => {
    if (open) query = '';
  });

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.label.toLowerCase().includes(q) || i.sublabel?.toLowerCase().includes(q));
  });
</script>

<Sheet {open} {title} {onclose}>
  {#if header}{@render header()}{/if}
  <div class="search">
    <Icon name="search" size={18} class="icon" />
    <input type="search" bind:value={query} {placeholder} aria-label={placeholder} autocomplete="off" />
  </div>
  {#if filtered.length === 0}
    <EmptyState text="No matches" />
  {:else}
    {#each filtered as item (item.id)}
      <LogRow onclick={() => onpick(item.id)}>
        <span class="text">
          <span class="name">{item.label}</span>
          {#if item.sublabel}<span class="sub">{item.sublabel}</span>{/if}
        </span>
      </LogRow>
    {/each}
  {/if}
</Sheet>

<style>
  .search {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 16px 6px;
    padding: 0 12px;
    min-height: var(--touch);
    background: #1c1c1c;
    border: 1px solid var(--outline);
    border-radius: var(--radius);
    color: var(--on-surface-variant);
  }
  .search:focus-within {
    border-color: var(--accent);
  }
  input {
    flex: 1;
    min-width: 0;
    height: var(--touch);
    background: transparent;
    border: 0;
    outline: none;
    color: var(--on-surface);
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .sub {
    font-size: 12px;
    color: var(--on-surface-variant);
  }
</style>
