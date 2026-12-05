<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';

  onMount(() => {
    void push('/dashboard');
  });
</script>
