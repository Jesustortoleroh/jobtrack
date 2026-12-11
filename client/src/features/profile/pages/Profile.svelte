<script lang="ts">
  import { push } from 'svelte-spa-router';
  import Input from '../../../lib/components/forms/Input.svelte';
  import { authClient } from '../../../lib/auth-client';
  import { toast } from '../../../lib/toast';

  type AccountSummary = {
    name: string;
    email: string;
    createdAt: Date | string;
  };

  const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(
    /\/$/,
    '',
  );
  const sessionStore = authClient.useSession();

  let session = $state(sessionStore.get());
  let account = $state<AccountSummary | null>(null);
  let profileName = $state('');
  let profileEmail = $state('');
  let currentPassword = $state('');
  let newPassword = $state('');
  let confirmPassword = $state('');
  let passwordError = $derived(
    confirmPassword && newPassword !== confirmPassword ? 'New passwords do not match.' : '',
  );
  let isSavingProfile = $state(false);
  let isChangingPassword = $state(false);
  let isSigningOut = $state(false);

  $effect(() => {
    let initializedUserId: string | null = null;

    return sessionStore.subscribe((value) => {
      session = value;
      const user = value.data?.user;
      if (!user || initializedUserId === user.id) return;

      initializedUserId = user.id;
      account = {
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      };
      profileName = user.name;
      profileEmail = user.email;
    });
  });

  function formatDate(value: Date | string) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return 'Date unavailable';

    return new Intl.DateTimeFormat(undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }

  function initials(name: string) {
    return name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }

  async function responseError(response: Response, fallback: string) {
    const payload: unknown = await response.json().catch(() => null);
    if (typeof payload === 'object' && payload !== null) {
      const body = payload as { error?: { message?: unknown }; message?: unknown };
      const message = body.error?.message ?? body.message;
      if (typeof message === 'string' && message.trim()) return message;
    }

    return `${fallback} (HTTP ${response.status})`;
  }

  async function handleProfileSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (isSavingProfile) return;
    const name = profileName.trim();
    const email = profileEmail.trim();

    if (!name || !email) {
      toast.error('Enter your name and email address.');
      return;
    }

    isSavingProfile = true;
    try {
      const response = await fetch(`${apiBaseUrl}/users/me`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email }),
      });

      if (!response.ok) {
        throw new Error(await responseError(response, 'We could not update your profile.'));
      }

      account = account ? { ...account, name, email } : account;
      profileName = name;
      profileEmail = email;
      toast.success('Profile updated successfully');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'We could not update your profile. Please try again.';
      toast.error(message);
      console.error('Failed to update profile:', error);
    } finally {
      isSavingProfile = false;
    }
  }

  async function handlePasswordSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (isChangingPassword) return;

    if (newPassword !== confirmPassword) {
      toast.error(passwordError);
      return;
    }

    isChangingPassword = true;
    try {
      const response = await fetch(`${apiBaseUrl}/users/me/password`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      if (!response.ok) {
        throw new Error(await responseError(response, 'We could not change your password.'));
      }

      currentPassword = '';
      newPassword = '';
      confirmPassword = '';
      toast.success('Password changed successfully');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'We could not change your password. Please try again.';
      toast.error(message);
      console.error('Failed to change password:', error);
    } finally {
      isChangingPassword = false;
    }
  }

  async function handleSignOut() {
    isSigningOut = true;
    try {
      const { error } = await authClient.signOut();
      if (error) {
        throw new Error(error.message ?? 'We could not sign you out. Please try again.');
      }

      void push('/login');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'We could not sign you out. Please try again.';
      toast.error(message);
      console.error('Failed to sign out:', error);
    } finally {
      isSigningOut = false;
    }
  }
</script>

<svelte:head>
  <title>Profile &amp; Settings — JobTrack</title>
  <meta name="description" content="Manage your JobTrack profile and account settings." />
</svelte:head>

<main class="profile-page">
  <header class="page-heading">
    <div>
      <p class="eyebrow"><span></span> Account</p>
      <h1>Profile &amp; Settings</h1>
      <p class="lede">Manage your profile details and keep your account secure.</p>
    </div>
    <button
      class="secondary-button sign-out-button"
      type="button"
      onclick={handleSignOut}
      disabled={isSigningOut}
    >
      {isSigningOut ? 'Signing out…' : 'Sign out'}
    </button>
  </header>

  {#if session.isPending}
    <p class="loading-message" role="status">Loading your profile…</p>
  {:else if account}
    <div class="profile-layout">
      <aside class="account-card" aria-labelledby="account-summary-title">
        <div class="avatar" aria-hidden="true">{initials(account.name) || '?'}</div>
        <h2 id="account-summary-title">{account.name}</h2>
        <p class="account-email">{account.email}</p>
        <div class="member-since">
          <span>Member since</span>
          <strong>{formatDate(account.createdAt)}</strong>
        </div>
      </aside>

      <div class="settings-forms">
        <section class="settings-card" aria-labelledby="profile-details-title">
          <div class="card-heading">
            <div>
              <p class="section-label">Your account</p>
              <h2 id="profile-details-title">Profile details</h2>
            </div>
          </div>
          <form class="settings-form" onsubmit={handleProfileSubmit}>
            <Input
              id="profile-name"
              label="Name"
              autocomplete="name"
              required
              disabled={isSavingProfile}
              bind:value={profileName}
            />
            <div class="email-field">
              <Input
                id="profile-email"
                label="Email address"
                type="email"
                autocomplete="email"
                required
                disabled
                bind:value={profileEmail}
              />
              <p class="field-hint">Email changes require verification (coming soon).</p>
            </div>
            <div class="form-actions">
              <button
                class="primary-button"
                type="submit"
                disabled={isSavingProfile}
                aria-busy={isSavingProfile}
              >
                {#if isSavingProfile}
                  <span class="spinner" aria-hidden="true"></span>
                  <span>Saving…</span>
                {:else}
                  Save profile
                {/if}
              </button>
            </div>
          </form>
        </section>

        <hr class="section-divider" aria-hidden="true" />

        <section class="settings-card" aria-labelledby="password-title">
          <div class="card-heading">
            <div>
              <p class="section-label">Account security</p>
              <h2 id="password-title">Change password</h2>
            </div>
          </div>
          <form class="settings-form" onsubmit={handlePasswordSubmit}>
            <Input
              id="current-password"
              label="Current password"
              type="password"
              autocomplete="current-password"
              required
              disabled={isChangingPassword}
              bind:value={currentPassword}
            />
            <Input
              id="new-password"
              label="New password"
              type="password"
              autocomplete="new-password"
              minlength={8}
              required
              disabled={isChangingPassword}
              bind:value={newPassword}
            />
            <Input
              id="confirm-password"
              label="Confirm new password"
              type="password"
              autocomplete="new-password"
              required
              disabled={isChangingPassword}
              error={passwordError}
              bind:value={confirmPassword}
            />
            <div class="form-actions">
              <button
                class="primary-button"
                type="submit"
                disabled={isChangingPassword}
                aria-busy={isChangingPassword}
              >
                {#if isChangingPassword}
                  <span class="spinner" aria-hidden="true"></span>
                  <span>Updating…</span>
                {:else}
                  Update password
                {/if}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  {:else}
    <section class="empty-card" role="alert">
      <h2>Profile unavailable</h2>
      <p>We could not load your account details. Please sign in again.</p>
      <button class="primary-button" type="button" onclick={() => void push('/login')}>
        Go to sign in
      </button>
    </section>
  {/if}
</main>

<style>
  .profile-page {
    width: min(1180px, calc(100% - 64px));
    margin: 0 auto;
    padding: 54px 0 100px;
  }

  .page-heading {
    margin-bottom: 34px;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
  }

  .eyebrow {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 15px;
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

  h1,
  h2,
  p {
    margin-top: 0;
  }

  h1 {
    margin-bottom: 12px;
    font: 600 clamp(38px, 5vw, 58px) / 1.05 'Manrope', sans-serif;
    letter-spacing: -2px;
  }

  .lede {
    margin-bottom: 0;
    color: var(--muted);
    line-height: 1.6;
  }

  .profile-layout {
    display: grid;
    grid-template-columns: minmax(250px, 0.72fr) minmax(0, 1.28fr);
    align-items: start;
    gap: 24px;
  }

  .account-card,
  .settings-card,
  .empty-card {
    border: 1px solid var(--line);
    border-radius: 5px;
    background: #fff;
    box-shadow: 0 10px 30px #22252208;
  }

  .account-card {
    padding: 30px;
    text-align: center;
  }

  .avatar {
    width: 76px;
    height: 76px;
    margin: 0 auto 18px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: #f5e1d9;
    color: var(--accent-dark);
    font: 700 24px 'Manrope', sans-serif;
  }

  .account-card h2 {
    margin-bottom: 8px;
    font: 700 21px 'Manrope', sans-serif;
    letter-spacing: -0.5px;
  }

  .account-email {
    margin-bottom: 26px;
    color: var(--muted);
    font-size: 13px;
    overflow-wrap: anywhere;
  }

  .member-since {
    padding-top: 18px;
    display: grid;
    gap: 6px;
    border-top: 1px solid var(--line);
    text-align: left;
  }

  .member-since span,
  .section-label {
    margin-bottom: 0;
    color: var(--muted);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 1.4px;
    text-transform: uppercase;
  }

  .member-since strong {
    font-size: 13px;
    font-weight: 600;
  }

  .settings-forms {
    min-width: 0;
    display: grid;
    gap: 20px;
  }

  .section-divider {
    width: 100%;
    margin: 0;
    border: 0;
    border-top: 1px solid var(--line);
  }

  .settings-card {
    padding: 26px;
  }

  .card-heading {
    margin-bottom: 23px;
  }

  .section-label {
    margin-bottom: 8px;
  }

  .settings-card h2,
  .empty-card h2 {
    margin-bottom: 0;
    font: 700 20px 'Manrope', sans-serif;
    letter-spacing: -0.5px;
  }

  .settings-form {
    display: grid;
    gap: 18px;
  }

  .email-field {
    display: grid;
    gap: 7px;
  }

  .field-hint {
    margin: 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.4;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    margin-top: 3px;
  }

  .primary-button,
  .secondary-button {
    min-height: 44px;
    padding: 0 18px;
    border: 1px solid transparent;
    border-radius: 3px;
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  }

  .primary-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
  }

  .spinner {
    width: 15px;
    height: 15px;
    border: 2px solid #ffffff70;
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .primary-button {
    background: var(--accent);
    color: #fff;
  }

  .primary-button:hover:not(:disabled) {
    background: var(--accent-dark);
  }

  .secondary-button {
    border-color: var(--line);
    background: transparent;
    color: var(--ink);
  }

  .secondary-button:hover:not(:disabled) {
    border-color: var(--ink);
    background: var(--ink);
    color: #fff;
  }

  .primary-button:disabled,
  .secondary-button:disabled {
    cursor: wait;
    opacity: 0.6;
  }

  .loading-message,
  .empty-card {
    padding: 26px;
  }

  .loading-message {
    color: var(--muted);
    text-align: center;
  }

  .empty-card {
    display: grid;
    justify-items: start;
    gap: 14px;
  }

  .empty-card p {
    margin-bottom: 0;
    color: var(--muted);
    line-height: 1.6;
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: none;
    }
  }

  @media (max-width: 760px) {
    .profile-page {
      width: min(100% - 36px, 560px);
      padding: 38px 0 72px;
    }

    .page-heading {
      align-items: flex-start;
      flex-direction: column;
      gap: 18px;
    }

    .profile-layout {
      grid-template-columns: 1fr;
    }

    .account-card {
      padding: 24px;
    }
  }

  @media (max-width: 420px) {
    .settings-card {
      padding: 20px;
    }

    .form-actions,
    .form-actions button {
      width: 100%;
    }
  }
</style>
