<script lang="ts">
  import { authClient } from '../auth-client';

  let {
    onError,
    disabled = false,
  }: {
    onError: (message: string) => void;
    disabled?: boolean;
  } = $props();

  let isLoading = $state(false);

  async function signInWithGoogle() {
    onError('');
    isLoading = true;

    try {
      const { error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/#/dashboard`,
      });

      if (error) {
        onError(error.message ?? 'We could not sign in with Google. Please try again.');
      }
    } catch {
      onError('We could not reach the server. Check your connection and try again.');
    } finally {
      isLoading = false;
    }
  }
</script>

<div class="social-sign-in">
  <div class="divider" aria-hidden="true"><span>or continue with</span></div>
  <button
    class="google-button"
    type="button"
    onclick={signInWithGoogle}
    disabled={disabled || isLoading}
  >
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94a11.05 11.05 0 0 1-4.8 7.24l7.73 5.99c4.51-4.17 7.11-10.31 7.11-17.7Z" />
      <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.76l-7.73-5.99c-2.14 1.44-4.89 2.29-8.17 2.29-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
    {isLoading ? 'Connecting to Google...' : 'Sign in with Google'}
  </button>
</div>

<style>
  .social-sign-in {
    display: grid;
    gap: 18px;
    margin-top: 20px;
  }

  .divider {
    display: flex;
    align-items: center;
    gap: 14px;
    color: var(--muted);
    font-size: 11px;
  }

  .divider::before,
  .divider::after {
    height: 1px;
    flex: 1;
    background: #d9d4ca;
    content: '';
  }

  .google-button {
    display: flex;
    min-height: 52px;
    align-items: center;
    justify-content: center;
    gap: 12px;
    border: 1px solid #d9d4ca;
    border-radius: 4px;
    background: #fff;
    color: var(--ink);
    cursor: pointer;
    font: inherit;
    font-size: 14px;
    font-weight: 650;
  }

  .google-button:hover:not(:disabled) {
    background: #faf9f6;
  }

  .google-button:disabled {
    cursor: wait;
    opacity: 0.7;
  }

  .google-button svg {
    width: 18px;
    height: 18px;
  }
</style>
