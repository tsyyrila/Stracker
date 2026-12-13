<!--
  Monospace text for numbers.
  Props: text?: string, children?: Snippet (used when text is absent), color?: string, weight?: number, class?: string
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { text, children, color, weight, class: cls = '' }: {
    text?: string;
    children?: Snippet;
    color?: string;
    weight?: number;
    class?: string;
  } = $props();
</script>

<span class="mono {cls}" style:color style:font-weight={weight}>{#if children}{@render children()}{:else}{text}{/if}</span>
