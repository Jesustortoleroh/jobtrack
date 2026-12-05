<script lang="ts">
  import { push } from 'svelte-spa-router';
  import ContactDetailsPage from './ContactDetailsPage.svelte';

  let { params = {} }: { params?: Record<string, string> } = $props();

  function navigate(path: string) {
    const destination =
      path === '/signin' ? '/login' : path === '/signup' ? '/register' : path;
    void push(destination);
  }
</script>

{#if params.id}
  <ContactDetailsPage contactId={params.id} onNavigate={navigate} />
{/if}
