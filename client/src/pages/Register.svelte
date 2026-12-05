<script lang="ts">
  import { push } from 'svelte-spa-router';
  import SignUpPage from './SignUpPage.svelte';

  function navigate(path: string) {
    const destination =
      path === '/signin' ? '/login' : path === '/signup' ? '/register' : path;
    void push(destination);
  }
</script>

<SignUpPage onNavigate={navigate} />
