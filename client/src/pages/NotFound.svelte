<script lang="ts">
  import { push } from 'svelte-spa-router';
</script>

<svelte:head>
  <title>Page not found — JobTrack</title>
</svelte:head>

<main class="not-found">
  <p class="eyebrow">404 · Page not found</p>
  <h1>This page isn't here.</h1>
  <p>Check the address or return to your JobTrack dashboard.</p>
  <button type="button" onclick={() => void push('/dashboard')}>Go to dashboard</button>
</main>

<style>
  .not-found { display: grid; justify-items: center; align-content: center; min-height: 100vh; padding: 24px; text-align: center; }
  .eyebrow { color: var(--accent-dark); font-size: 12px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; }
  h1 { margin: 8px 0; font: 600 clamp(38px, 6vw, 64px)/1.1 'Manrope', sans-serif; letter-spacing: -2px; }
  p:not(.eyebrow) { color: var(--muted); line-height: 1.6; }
  button { margin-top: 16px; padding: 13px 18px; border: 0; border-radius: 3px; background: var(--accent); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
</style>
