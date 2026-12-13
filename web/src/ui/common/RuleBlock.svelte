<!--
  Content with a 3 px rule on its left: accent when active, grey otherwise.
  Props: active?: boolean (true), children: Snippet, class?: string
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { active = true, children, class: cls = '' }: {
    active?: boolean;
    children: Snippet;
    class?: string;
  } = $props();
</script>

<div class="rule {cls}" class:active>
  {@render children()}
</div>

<style>
  .rule {
    margin-left: 16px;
    padding-left: 12px;
    border-left: 3px solid var(--outline-variant);
  }
  .rule.active {
    border-left-color: var(--accent);
  }
</style>
