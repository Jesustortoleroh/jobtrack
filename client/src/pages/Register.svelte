<script lang="ts">
  import { push } from 'svelte-spa-router';
  import Input from '../lib/components/forms/Input.svelte';
  import GoogleSignInButton from '../lib/components/GoogleSignInButton.svelte';
  import PasswordChecklist from '../lib/components/ui/PasswordChecklist.svelte';
  import { authClient } from '../lib/auth-client';
  import { toast } from '../lib/toast';

  let displayName = $state('');
  let email = $state('');
  let password = $state('');
  let isPasswordValid = $derived(
    password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password),
  );
  let isSubmitting = $state(false);
  let errorMessage = $state('');

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    errorMessage = '';
    isSubmitting = true;

    try {
      const { error } = await authClient.signUp.email({
        name: displayName.trim(),
        email: email.trim(),
        password,
      });

      if (error) {
        errorMessage = error.message ?? 'We could not create your account. Please try again.';
        return;
      }

      toast.success('Account created. Check your email for a verification link.');
      void push('/login');
    } catch {
      errorMessage = 'We could not reach the server. Check your connection and try again.';
    } finally {
      isSubmitting = false;
    }
  }

  function navigateToSignIn(event: MouseEvent) {
    event.preventDefault();
    void push('/login');
  }
</script>

<svelte:head>
  <meta
    name="description"
    content="Create a JobTrack account and bring your job search into one focused workspace."
  />
</svelte:head>

<main class="auth-page">
  <a class="brand" href="/" aria-label="JobTrack home">
    <span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24"
        ><path d="M5 8.5h14v10H5zM9 8.5V6h6v2.5M5 12h14M10 12v2h4v-2" /></svg
      >
    </span>
    <span>JobTrack</span>
  </a>

  <section class="auth-card" aria-labelledby="signup-title">
    <p class="eyebrow"><span></span> Start tracking free</p>
    <h1 id="signup-title">Create your<br /><em>workspace.</em></h1>
    <p class="auth-lede">
      A calmer job search starts with one place for every application, interview, and follow-up.
    </p>

    <form onsubmit={handleSubmit}>
      <Input
        id="display-name"
        label="Display name"
        autocomplete="name"
        placeholder="Taylor Morgan"
        required
        bind:value={displayName}
        disabled={isSubmitting}
      />
      <Input
        id="email"
        label="Email address"
        type="email"
        autocomplete="email"
        placeholder="taylor@example.com"
        required
        bind:value={email}
        disabled={isSubmitting}
      />
      <Input
        id="password"
        label="Password"
        type="password"
        autocomplete="new-password"
        placeholder="At least 8 characters"
        minlength={8}
        required
        bind:value={password}
        disabled={isSubmitting}
      />
      <PasswordChecklist {password} />

      {#if errorMessage}
        <p class="form-error" role="alert">{errorMessage}</p>
      {/if}

      <button
        class="button button-primary submit-button"
        type="submit"
        disabled={!isPasswordValid || isSubmitting}
      >
        {isSubmitting ? 'Creating account…' : 'Create account'}
        {#if !isSubmitting}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 6 6-6 6M3 10h10" /></svg>
        {/if}
      </button>
    </form>

    <GoogleSignInButton onError={(message) => (errorMessage = message)} disabled={isSubmitting} />

    <p class="auth-switch">
      Already have an account? <a href="/login" onclick={navigateToSignIn}>Sign in</a>
    </p>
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
