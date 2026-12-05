<script lang="ts">
  import { push } from 'svelte-spa-router';
  import ContactsPage from './ContactsPage.svelte';

  function navigate(path: string) {
    const destination =
      path === '/signin' ? '/login' : path === '/signup' ? '/register' : path;
    void push(destination);
  }
</script>

<ContactsPage onNavigate={navigate} />
