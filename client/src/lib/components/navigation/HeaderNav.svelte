<script lang="ts">
  import { authClient } from '../../auth-client';

  let {
    onNavigate,
  }: {
    onNavigate: (path: string) => void;
  } = $props();

  let isSigningOut = $state(false);
  let errorMessage = $state('');
  // Only used on small screens, where the links are inside a menu.
  let isMenuOpen = $state(false);

  function go(path: string) {
    isMenuOpen = false;
    onNavigate(path);
  }

  async function handleSignOut() {
    errorMessage = '';
    isSigningOut = true;

    try {
      const { error } = await authClient.signOut();

      if (error) {
        errorMessage = error.message ?? 'We could not sign you out. Please try again.';
        return;
      }

      go('/');
    } catch {
      errorMessage = 'We could not reach the server. Please try again.';
    } finally {
      isSigningOut = false;
    }
  }
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && (isMenuOpen = false)} />

<header class="app-header">
  <button class="brand brand-button" type="button" onclick={() => go('/dashboard')} aria-label="JobTrack dashboard">
    <span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M5 8.5h14v10H5zM9 8.5V6h6v2.5M5 12h14M10 12v2h4v-2" /></svg>
    </span>
    <span>JobTrack</span>
  </button>

  <button
    class="menu-toggle"
    type="button"
    aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
    aria-expanded={isMenuOpen}
    aria-controls="app-nav"
    onclick={() => (isMenuOpen = !isMenuOpen)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {#if isMenuOpen}
        <path d="M6 6l12 12M18 6 6 18" />
      {:else}
        <path d="M4 7h16M4 12h16M4 17h16" />
      {/if}
    </svg>
  </button>

  <nav id="app-nav" class:is-open={isMenuOpen} aria-label="Account navigation">
    <button class="dashboard-link" type="button" onclick={() => go('/dashboard')}>Dashboard</button>
    <button class="contacts-link" type="button" onclick={() => go('/contacts')}>Contacts</button>
    <button class="resumes-link" type="button" onclick={() => go('/resumes')}>Resumes</button>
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
    position: relative;
    z-index: 10;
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

  .menu-toggle {
    display: none;
  }

  nav button {
    border: 0;
    background: none;
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
  }

  .dashboard-link:hover,
  .contacts-link:hover,
  .resumes-link:hover {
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

    /* Big enough to tap easily (48px). */
    .menu-toggle {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      margin-right: -8px;
      padding: 0;
      border: 0;
      background: none;
      color: var(--ink);
      cursor: pointer;
    }

    .menu-toggle svg {
      width: 28px;
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-width: 2;
    }

    /* The links drop down under the header when the menu is open. These also
       override the landing page's global nav styles in app.css. */
    nav {
      display: none;
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
      padding: 12px 0 16px;
      border-bottom: 1px solid var(--line);
      background: var(--paper);
      box-shadow: 0 16px 24px #22222214;
    }

    nav.is-open {
      display: flex;
    }

    nav button {
      padding: 14px 4px;
      font-size: 15px;
      text-align: left;
    }

    .sign-out-button {
      margin-top: 8px;
      padding: 14px;
      text-align: center;
    }
  }
</style>
