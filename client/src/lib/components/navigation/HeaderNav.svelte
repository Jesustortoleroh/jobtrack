<script lang="ts">
  import { authClient } from '../../auth-client';

  let {
    onNavigate,
  }: {
    onNavigate: (path: string) => void;
  } = $props();

  let isSigningOut = $state(false);
  let errorMessage = $state('');

  async function handleSignOut() {
    errorMessage = '';
    isSigningOut = true;

    try {
      const { error } = await authClient.signOut();

      if (error) {
        errorMessage = error.message ?? 'We could not sign you out. Please try again.';
        return;
      }

      onNavigate('/');
    } catch {
      errorMessage = 'We could not reach the server. Please try again.';
    } finally {
      isSigningOut = false;
    }
  }
</script>

<header class="app-header">
  <button class="brand brand-button" type="button" onclick={() => onNavigate('/dashboard')} aria-label="JobTrack dashboard">
    <span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M5 8.5h14v10H5zM9 8.5V6h6v2.5M5 12h14M10 12v2h4v-2" /></svg>
    </span>
    <span>JobTrack</span>
  </button>

  <nav aria-label="Account navigation">
    <button class="dashboard-link" type="button" onclick={() => onNavigate('/dashboard')}>Dashboard</button>
    <button class="contacts-link" type="button" onclick={() => onNavigate('/contacts')}>Contacts</button>
    <button class="sign-out-button" type="button" onclick={handleSignOut} disabled={isSigningOut}>
      {isSigningOut ? 'Signing out…' : 'Sign out'}
    </button>
  </nav>
</header>

{#if errorMessage}
  <p class="nav-error" role="alert">{errorMessage}</p>
{/if}

<style>
  .app-header {
    width: min(1320px, calc(100% - 64px));
    height: 84px;
    margin: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--line);
  }

  .brand-button {
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }

  nav {
    display: flex;
    align-items: center;
    gap: 28px;
  }

  nav button {
    border: 0;
    background: none;
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
  }

  .dashboard-link:hover {
    color: var(--accent);
  }

  .sign-out-button {
    padding: 11px 18px;
    border: 1px solid var(--ink);
    border-radius: 3px;
    transition: 0.2s ease;
  }

  .sign-out-button:hover:not(:disabled) {
    background: var(--ink);
    color: #fff;
  }

  .sign-out-button:disabled {
    cursor: wait;
    opacity: 0.6;
  }

  .nav-error {
    width: min(1320px, calc(100% - 64px));
    margin: 12px auto 0;
    color: #8c321e;
    font-size: 12px;
    text-align: right;
  }

  @media (max-width: 720px) {
    .app-header,
    .nav-error {
      width: min(100% - 36px, 1180px);
    }

    .app-header {
      height: 70px;
    }

    nav {
      gap: 12px;
    }

    .dashboard-link,
    .contacts-link {
      display: none;
    }

    .sign-out-button {
      padding: 9px 13px;
    }
  }
</style>
