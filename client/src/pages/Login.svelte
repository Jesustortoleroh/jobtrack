<script lang="ts">
  import { push } from 'svelte-spa-router';
  import SignInPage from './SignInPage.svelte';

  function navigate(path: string) {
    const destination =
      path === '/signup' ? '/register' : path === '/signin' ? '/login' : path;
    void push(destination);
  }
</script>

<SignInPage onNavigate={navigate} />
