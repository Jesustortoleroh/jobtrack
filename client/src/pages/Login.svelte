<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import Input from '../lib/components/forms/Input.svelte';
  import GoogleSignInButton from '../lib/components/GoogleSignInButton.svelte';
  import { authClient } from '../lib/auth-client';

  function navigate(path: string) {
    const destination =
      path === '/signup' ? '/register' : path === '/signin' ? '/login' : path;
    void push(destination);
  }

  let {
    onNavigate = navigate,
  }: {
    onNavigate?: (path: string) => void;
  } = $props();

  let email = $state('');
  let password = $state('');
  let isSubmitting = $state(false);
  let errorMessage = $state('');
  let verificationStatus = $state<'verified' | 'failed' | null>(null);

  onMount(() => {
    const query = window.location.hash.split('?').slice(1).join('?');
    const verified = new URLSearchParams(query).get('verified');

    if (verified === 'true') verificationStatus = 'verified';
    if (verified === 'false') verificationStatus = 'failed';
  });

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    errorMessage = '';
    isSubmitting = true;

    try {
      const { error } = await authClient.signIn.email({
        email: email.trim(),
        password,
      });

      if (error) {
        errorMessage = error.message ?? 'The email or password you entered is incorrect.';
        return;
      }

      onNavigate('/dashboard');
    } catch {
      errorMessage = 'We could not reach the server. Check your connection and try again.';
    } finally {
      isSubmitting = false;
    }
  }

  function navigateToSignUp(event: MouseEvent) {
    event.preventDefault();
    onNavigate('/signup');
  }
</script>

<svelte:head>
  <meta name="description" content="Sign in to your JobTrack workspace." />
</svelte:head>

<main class="auth-page">
  <a class="brand" href="/" aria-label="JobTrack home">
    <span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M5 8.5h14v10H5zM9 8.5V6h6v2.5M5 12h14M10 12v2h4v-2" /></svg>
    </span>
    <span>JobTrack</span>
  </a>

  <section class="auth-card" aria-labelledby="signin-title">
    <p class="eyebrow"><span></span> Welcome back</p>
    <h1 id="signin-title">Return to your<br /><em>workspace.</em></h1>
    <p class="auth-lede">Sign in to pick up where you left off and keep your search moving forward.</p>

    {#if verificationStatus === 'verified'}
      <p class="form-success" role="status">Email verified. You can now sign in.</p>
    {:else if verificationStatus === 'failed'}
      <p class="form-error" role="alert">This verification link is invalid or expired.</p>
    {/if}

    <form onsubmit={handleSubmit}>
      <Input id="email" label="Email address" type="email" autocomplete="email" placeholder="taylor@example.com" required bind:value={email} disabled={isSubmitting} />
      <Input id="password" label="Password" type="password" autocomplete="current-password" placeholder="Your password" required bind:value={password} disabled={isSubmitting} />

      {#if errorMessage}
        <p class="form-error" role="alert">{errorMessage}</p>
      {/if}

      <button class="button button-primary submit-button" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
        {#if !isSubmitting}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 6 6-6 6M3 10h10" /></svg>
        {/if}
      </button>
    </form>

    <GoogleSignInButton onError={(message) => (errorMessage = message)} disabled={isSubmitting} />

    <p class="auth-switch">New to JobTrack? <a href="/signup" onclick={navigateToSignUp}>Create an account</a></p>
  </section>

  <p class="auth-note">Your applications are personal. Your data stays yours.</p>
</main>

<style>
  .auth-page {
    min-height: 100vh;
    padding: 32px clamp(20px, 5vw, 72px);
    display: grid;
    grid-template-rows: auto 1fr auto;
    background: linear-gradient(115deg, transparent 0 63%, #e9674514 63% 100%), var(--paper);
  }

  .auth-card {
    width: min(100%, 470px);
    margin: 54px auto;
    align-self: center;
  }

  h1 {
    font-size: clamp(52px, 7vw, 78px);
  }

  .auth-lede {
    margin: 24px 0 32px;
    color: var(--muted);
    font-size: 15px;
    line-height: 1.7;
  }

  form {
    display: grid;
    gap: 20px;
  }

  .submit-button {
    width: 100%;
    min-height: 52px;
    margin-top: 4px;
    justify-content: space-between;
  }

  .submit-button:disabled {
    cursor: wait;
    opacity: 0.7;
    transform: none;
  }

  .form-error {
    margin: -4px 0 0;
    padding: 11px 13px;
    border-left: 3px solid var(--accent);
    background: #f5e5df;
    color: #8c321e;
    font-size: 12px;
    line-height: 1.5;
  }

  .form-success {
    margin: 0 0 20px;
    padding: 11px 13px;
    border-left: 3px solid #45805e;
    background: #e5f0e9;
    color: #303f36;
    font-size: 12px;
    line-height: 1.5;
  }

  .auth-switch,
  .auth-note {
    color: var(--muted);
    font-size: 12px;
    text-align: center;
  }

  .auth-switch {
    margin: 24px 0 0;
  }

  .auth-switch a {
    color: var(--ink);
    font-weight: 700;
  }

  .auth-note {
    margin: 0;
  }

  @media (max-width: 600px) {
    .auth-page {
      padding: 22px 18px;
      background: var(--paper);
    }

    .auth-card {
      margin: 56px auto;
    }

    h1 {
      font-size: clamp(48px, 15vw, 65px);
      letter-spacing: -3px;
    }
  }
</style>
