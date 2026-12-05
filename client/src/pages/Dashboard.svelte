<script lang="ts">
  import { push } from 'svelte-spa-router';
  import DashboardPage from './DashboardPage.svelte';

  function navigate(path: string) {
    const destination =
      path === '/signin'
        ? '/login'
        : path === '/signup'
          ? '/register'
          : path;
    void push(destination);
  }
</script>

<DashboardPage onNavigate={navigate} />
