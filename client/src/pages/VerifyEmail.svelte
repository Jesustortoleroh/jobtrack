<script lang="ts">
  import { onMount } from 'svelte';

  let message = $state('Verifying your email address…');
  let hasToken = $state(true);

  onMount(() => {
    const query = window.location.hash.split('?').slice(1).join('?');
    const token = new URLSearchParams(query).get('token');

    if (!token) {
      message = 'This verification link is missing its token. Request a new email and try again.';
      hasToken = false;
      return;
    }

    const backendUrl = (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(
      /\/+$/,
      '',
    );
    window.location.replace(
      `${backendUrl}/auth/verify-email?token=${encodeURIComponent(token)}`,
    );
  });
</script>

<svelte:head>
  <meta name="description" content="Verify your JobTrack email address." />
</svelte:head>

<main class="verify-page">
  <section class="verify-card" aria-labelledby="verify-title">
    <p class="eyebrow"><span></span> JobTrack</p>
    <h1 id="verify-title">Verifying your<br /><em>email.</em></h1>
    <p role={hasToken ? 'status' : 'alert'} aria-live="polite">{message}</p>
    {#if !hasToken}
      <a href="/#/login">Return to sign in</a>
    {/if}
  </section>
</main>

<style>
  .verify-page {
    min-height: 100vh;
    padding: 32px clamp(20px, 5vw, 72px);
    display: grid;
    place-items: center;
    background: var(--paper);
  }

  .verify-card {
    width: min(100%, 470px);
  }

  .eyebrow {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 22px;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 2px;
    text-transform: uppercase;
  }

  .eyebrow span {
    width: 28px;
    height: 1px;
    background: var(--accent);
  }

  h1 {
    margin: 0;
    font-family: 'Manrope', sans-serif;
    font-size: clamp(52px, 7vw, 78px);
    font-weight: 600;
    letter-spacing: -4px;
    line-height: 0.98;
  }

  h1 em {
    color: var(--accent);
    font-family: 'Newsreader', serif;
    font-weight: 500;
  }

  .verify-card > p:not(.eyebrow) {
    margin: 24px 0;
    color: var(--muted);
    font-size: 15px;
    line-height: 1.7;
  }

  a {
    color: var(--ink);
    font-weight: 700;
  }
</style>
