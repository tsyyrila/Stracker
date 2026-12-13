<!--
  Centered grey message for empty lists.
  Props: text: string
-->
<script lang="ts">
  let { text }: { text: string } = $props();
</script>

<p class="empty">{text}</p>

<style>
  .empty {
    margin: 0;
    padding: 24px 16px;
    text-align: center;
    color: var(--on-surface-variant);
  }
</style>
