<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import HeaderNav from '../lib/components/navigation/HeaderNav.svelte';
  import { toast } from '../lib/toast';

  type Application = {
    _id: string;
    company: string;
    jobTitle: string;
    status?: string;
    location?: string | null;
    dateApplied?: string | null;
    nextAction?: string | null;
  };

  let applications = $state<Application[]>([]);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let search = $state('');

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');
  const visibleApplications = $derived.by(() => {
    const query = search.trim().toLocaleLowerCase();
    return applications.filter((application) =>
      `${application.company} ${application.jobTitle} ${application.status ?? ''}`
        .toLocaleLowerCase()
        .includes(query),
    );
  });

  async function loadApplications() {
    isLoading = true;
    hasLoadError = false;

    try {
      const response = await fetch(`${baseUrl()}/applications`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error(`Applications request failed (${response.status})`);

      const result = (await response.json()) as { data: Application[] };
      applications = result.data;
    } catch (error) {
      hasLoadError = true;
      toast.error('We could not load your applications. Please try again.');
      console.error('Failed to load applications:', error);
    } finally {
      isLoading = false;
    }
  }

  function navigate(path: string) {
    void push(path);
  }

  function formatDate(value?: string | null) {
    if (!value) return 'Not set';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Not set'
      : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
  }

  onMount(loadApplications);
</script>

<svelte:head>
  <title>Applications — JobTrack</title>
</svelte:head>

<HeaderNav onNavigate={navigate} />

<main class="applications-page">
  <section class="page-heading">
    <div>
      <p class="eyebrow"><span></span> Your search</p>
      <h1>Applications</h1>
      <p class="lede">Keep every opportunity and next step in one place.</p>
    </div>
    <label class="search-field">
      <span class="sr-only">Search applications</span>
      <input bind:value={search} type="search" placeholder="Search company or role" />
    </label>
  </section>

  {#if isLoading}
    <p class="status-panel" role="status">Loading applications…</p>
  {:else if hasLoadError}
    <section class="status-panel error-panel" role="alert">
      <p>Applications could not be loaded.</p>
      <button type="button" onclick={loadApplications}>Try again</button>
    </section>
  {:else if visibleApplications.length}
    <section class="application-list" aria-label="Applications">
      {#each visibleApplications as application (application._id)}
        <button
          class="application-card"
          type="button"
          onclick={() => navigate(`/applications/${encodeURIComponent(application._id)}`)}
        >
          <span class="company-mark" aria-hidden="true">
            {application.company.trim().slice(0, 1).toUpperCase()}
          </span>
          <span class="application-info">
            <strong>{application.jobTitle}</strong>
            <span>{application.company}{application.location ? ` · ${application.location}` : ''}</span>
          </span>
          <span class="application-meta">
            <span class="status">{application.status ?? 'wishlist'}</span>
            <span>{application.nextAction ?? `Applied ${formatDate(application.dateApplied)}`}</span>
          </span>
          <span class="arrow" aria-hidden="true">↗</span>
        </button>
      {/each}
    </section>
  {:else}
    <section class="empty-state">
      <h2>{search ? 'No matching applications' : 'Your list is clear'}</h2>
      <p>
        {search
          ? 'Try another company, role, or status.'
          : 'Applications will appear here once you add an opportunity.'}
      </p>
      {#if search}
        <button class="secondary-button" type="button" onclick={() => (search = '')}>Clear search</button>
      {/if}
    </section>
  {/if}
</main>

<style>
  .applications-page { width: min(1120px, calc(100% - 64px)); margin: 0 auto; padding: 54px 0 100px; }
  .page-heading { display: flex; align-items: end; justify-content: space-between; gap: 24px; margin-bottom: 34px; }
  .eyebrow { display: flex; align-items: center; gap: 10px; margin: 0 0 16px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
  .eyebrow span { width: 28px; height: 1px; background: var(--accent); }
  h1 { margin: 0; font: 600 clamp(38px, 5vw, 58px)/1.05 'Manrope', sans-serif; letter-spacing: -2px; }
  .lede { color: var(--muted); line-height: 1.6; }
  .search-field input { width: min(320px, 34vw); padding: 13px 15px; border: 1px solid var(--line); border-radius: 4px; background: #fff; font: inherit; }
  .application-list { display: grid; gap: 12px; }
  .application-card { display: flex; align-items: center; gap: 18px; width: 100%; padding: 18px; border: 1px solid var(--line); border-radius: 5px; background: #fff; text-align: left; cursor: pointer; transition: border-color .2s, transform .2s; }
  .application-card:hover { border-color: var(--accent); transform: translateY(-1px); }
  .company-mark { display: grid; place-items: center; flex: 0 0 44px; height: 44px; border-radius: 50%; background: var(--cream); color: var(--green); font-weight: 700; }
  .application-info, .application-meta { display: grid; gap: 5px; }
  .application-info { flex: 1; }
  .application-info strong { font-size: 15px; }
  .application-info span, .application-meta { color: var(--muted); font-size: 12px; }
  .application-meta { justify-items: end; }
  .status { color: var(--ink); text-transform: capitalize; }
  .arrow { color: var(--accent); font-size: 18px; }
  .status-panel, .empty-state { padding: 36px; border: 1px solid var(--line); border-radius: 5px; background: #fff; text-align: center; color: var(--muted); }
  .empty-state h2 { color: var(--ink); font-size: 21px; letter-spacing: -0.5px; }
  .empty-state p { line-height: 1.6; }
  .error-panel button, .secondary-button { padding: 10px 14px; border: 1px solid var(--line); border-radius: 3px; background: transparent; cursor: pointer; }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
  @media (max-width: 700px) {
    .applications-page { width: calc(100% - 36px); padding-top: 38px; }
    .page-heading { align-items: stretch; flex-direction: column; }
    .search-field input { width: 100%; }
    .application-card { gap: 12px; padding: 14px; }
    .application-meta { display: none; }
  }
</style>
