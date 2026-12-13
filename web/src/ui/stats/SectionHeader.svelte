<!--
  Small uppercase heading above a group of rows.
  Props: text: string
-->
<script lang="ts">
  let { text }: { text: string } = $props();
</script>

<h2>{text}</h2>

<style>
  h2 {
    margin: 16px 16px 4px;
    font-size: 12px;
    font-weight: 500;
    color: var(--on-surface-variant);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
</style>
