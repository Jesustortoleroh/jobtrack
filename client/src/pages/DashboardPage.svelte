<script lang="ts">
  import { onMount } from 'svelte';
  import HeaderNav from '../lib/components/navigation/HeaderNav.svelte';
  import { authClient } from '../lib/auth-client';

  let {
    onNavigate,
  }: {
    onNavigate: (path: string) => void;
  } = $props();

  let isCheckingSession = $state(true);

  onMount(async () => {
    try {
      const { data } = await authClient.getSession();

      if (!data) {
        onNavigate('/signin');
        return;
      }

      isCheckingSession = false;
    } catch {
      onNavigate('/signin');
    }
  });
</script>

{#if isCheckingSession}
  <main class="loading-state" aria-live="polite">Loading your workspace…</main>
{:else}
  <HeaderNav {onNavigate} />
  <main class="dashboard-page">
    <p class="eyebrow"><span></span> My workspace</p>
    <h1>Dashboard</h1>
    <p>Your JobTrack workspace is ready. Your applications will live here.</p>
  </main>
{/if}

<style>
  .loading-state {
    min-height: 100vh;
    display: grid;
    place-items: center;
    color: var(--muted);
    font-size: 13px;
  }

  .dashboard-page {
    width: min(1180px, calc(100% - 80px));
    margin: auto;
    padding: 96px 0;
  }

  h1 {
    font-size: clamp(58px, 8vw, 94px);
  }

  .dashboard-page > p:last-child {
    max-width: 480px;
    margin: 26px 0 0;
    color: var(--muted);
    font-size: 15px;
    line-height: 1.7;
  }

  @media (max-width: 720px) {
    .dashboard-page {
      width: min(100% - 36px, 1180px);
      padding: 68px 0;
    }
  }
</style>
