<!--
  Library and Settings icon buttons for the TopBar actions of the four main tabs. No props.
-->
<script lang="ts">
  import { navigate } from '../../router';
  import Icon from './Icon.svelte';
</script>

<button type="button" class="top-action" aria-label="Library" onclick={() => navigate('/library')}><Icon name="library" size={22} /></button>
<button type="button" class="top-action" aria-label="Settings" onclick={() => navigate('/settings')}><Icon name="settings" size={22} /></button>
