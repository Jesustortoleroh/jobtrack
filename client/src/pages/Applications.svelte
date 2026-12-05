<script lang="ts">
  import { onMount } from 'svelte';
  import ApplicationCard from '../lib/components/ApplicationCard.svelte';
  import Dialog from '../lib/components/Dialog.svelte';
  import Input from '../lib/components/forms/Input.svelte';
  import HeaderNav from '../lib/components/navigation/HeaderNav.svelte';
  import { toast } from '../lib/toast';

  let {
    onNavigate,
    initialDialogOpen = false,
  }: {
    onNavigate: (path: string) => void;
    initialDialogOpen?: boolean;
  } = $props();

  type ApplicationStatus = 'wishlist' | 'applied' | 'interviewing' | 'offer' | 'closed';

  import { push } from 'svelte-spa-router';
  import HeaderNav from '../lib/components/navigation/HeaderNav.svelte';
  import { toast } from '../lib/toast';

  type Application = {
    _id: string;
    company: string;
    jobTitle: string;
    status: ApplicationStatus;
    location?: string | null;
    nextAction?: string | null;
    nextActionAt?: string | null;
  };

  const columns: { status: ApplicationStatus; label: string }[] = [
    { status: 'wishlist', label: 'Wishlist' },
    { status: 'applied', label: 'Applied' },
    { status: 'interviewing', label: 'Interviewing' },
    { status: 'offer', label: 'Offer' },
    { status: 'closed', label: 'Closed' },
  ];

  const apiUrl = `${(
    import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api'
  ).replace(/\/$/, '')}/applications`;

  let applications = $state<Application[]>([]);
  let isLoading = $state(true);
  let loadError = $state('');
  let isAddDialogOpen = $state(false);
  let isCreating = $state(false);
  let company = $state('');
  let jobTitle = $state('');
  let location = $state('');

  const applicationsByStatus = $derived.by(() => {
    const grouped: Record<ApplicationStatus, Application[]> = {
      wishlist: [],
      applied: [],
      interviewing: [],
      offer: [],
      closed: [],
    };

    for (const application of applications) {
      grouped[application.status]?.push(application);
    }

    return grouped;
  });

  $effect(() => {
    document.title = `Applications (${applications.length}) — JobTrack`;
  });

  $effect(() => {
    isAddDialogOpen = initialDialogOpen;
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
    loadError = '';

    try {
      const loadedApplications: Application[] = [];
      let page = 1;
      let totalPages = 1;

      do {
        const response = await fetch(`${apiUrl}?page=${page}&limit=100`, {
          credentials: 'include',
        });
        if (!response.ok) {
          throw new Error(`Applications request failed (${response.status})`);
        }

        const result = (await response.json()) as {
          data: Application[];
          pagination?: { pages: number };
        };
        if (!Array.isArray(result.data)) {
          throw new Error('Applications response did not contain an application list');
        }

        loadedApplications.push(...result.data);
        totalPages = result.pagination?.pages ?? page;
        page += 1;
      } while (page <= totalPages);

      applications = loadedApplications;
    } catch (error) {
      loadError = 'We could not load applications. Check your connection and try again.';
      toast.error(loadError);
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

  async function createApplication(event: SubmitEvent) {
    event.preventDefault();
    isCreating = true;

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: company.trim(),
          jobTitle: jobTitle.trim(),
          location: location.trim() || null,
        }),
      });
      if (!response.ok) {
        throw new Error(`Application creation failed (${response.status})`);
      }

      company = '';
      jobTitle = '';
      location = '';
      isAddDialogOpen = false;
      toast.success('Application added.');
      await loadApplications();
    } catch (error) {
      toast.error('We could not add this application. Please try again.');
      console.error('Failed to create application:', error);
    } finally {
      isCreating = false;
    }
  }

  onMount(() => {
    void loadApplications();
  });
</script>

<svelte:head>
  <meta name="description" content="Track every job application on your JobTrack board." />
</svelte:head>

<HeaderNav {onNavigate} />

<main class="applications-page">
  <div class="page-heading">
    <div>
      <p class="eyebrow"><span></span> Your search</p>
      <h1>Applications</h1>
      <p class="lede">Keep every opportunity moving forward.</p>
    </div>
    <button class="add-button" type="button" onclick={() => (isAddDialogOpen = true)}>
      + Add Application
    </button>
  </div>

  {#if isLoading}
    <div class="board-message" role="status">Loading your applications…</div>
  {:else if loadError}
    <div class="board-message error-message" role="alert">
      <p>{loadError}</p>
      <button type="button" onclick={() => void loadApplications()}>Try again</button>
    </div>
  {:else}
    <div class="board-scroll" aria-label="Application board">
      <div class="board-columns">
        {#each columns as column (column.status)}
          {@const columnApplications = applicationsByStatus[column.status]}
          <section class="board-column" aria-labelledby={`column-${column.status}`}>
            <header class="column-heading">
              <h2 id={`column-${column.status}`}>{column.label}</h2>
              <span class="count-badge">{columnApplications.length}</span>
            </header>

            <div class="column-cards">
              {#if columnApplications.length}
                {#each columnApplications as application (application._id)}
                  <ApplicationCard {application} />
                {/each}
              {:else}
                <p class="empty-column">No applications yet</p>
              {/if}
            </div>
          </section>
        {/each}
      </div>
    </div>
  {/if}
</main>

<Dialog
  id="add-application"
  title="Add application"
  description="Add the role and company to your board."
  bind:open={isAddDialogOpen}
>
  <form id="application-form" class="application-form" onsubmit={createApplication}>
    <Input id="company" label="Company" bind:value={company} required disabled={isCreating} />
    <Input id="job-title" label="Job title" bind:value={jobTitle} required disabled={isCreating} />
    <Input id="location" label="Location" bind:value={location} disabled={isCreating} />
  </form>

  {#snippet footer()}
    <div class="dialog-actions">
      <button
        class="cancel-button"
        type="button"
        onclick={() => (isAddDialogOpen = false)}
        disabled={isCreating}
      >
        Cancel
      </button>
      <button
        class="add-button"
        type="submit"
        form="application-form"
        disabled={isCreating}
      >
        {isCreating ? 'Adding…' : 'Add application'}
      </button>
    </div>
  {/snippet}
</Dialog>

<style>
  .applications-page {
    width: min(1400px, calc(100% - 64px));
    margin: 0 auto;
    padding: 52px 0 90px;
  }

  .page-heading {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 32px;
  }

  .eyebrow {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 16px;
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
    font: 600 clamp(42px, 6vw, 68px) / 1.05 'Manrope', sans-serif;
    letter-spacing: -3px;
  }

  .lede {
    margin: 12px 0 0;
    color: var(--muted);
    font-size: 14px;
  }

  .add-button {
    min-height: 44px;
    padding: 0 18px;
    border: 0;
    border-radius: 3px;
    background: var(--accent);
    color: #fff;
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s ease, transform 0.2s ease;
  }

  .add-button:hover:not(:disabled) {
    transform: translateY(-1px);
    background: var(--accent-dark);
  }

  .add-button:disabled,
  .cancel-button:disabled {
    cursor: wait;
    opacity: 0.6;
  }

  .board-scroll {
    overflow-x: auto;
    padding: 16px;
    border: 1px solid #e4e4df;
    border-radius: 6px;
    background: #eeeee9;
    scrollbar-color: #b8b9b1 transparent;
    scrollbar-width: thin;
  }

  .board-columns {
    display: flex;
    gap: 14px;
    width: max-content;
    min-width: 100%;
  }

  .board-column {
    width: 260px;
    min-height: 330px;
    flex: 0 0 260px;
  }

  .column-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 42px;
    margin-bottom: 12px;
    padding: 0 2px;
  }

  .column-heading h2 {
    margin: 0;
    color: var(--ink);
    font: 700 14px 'Manrope', sans-serif;
    letter-spacing: -0.2px;
  }

  .count-badge {
    display: grid;
    min-width: 26px;
    height: 26px;
    padding: 0 7px;
    place-items: center;
    border: 1px solid #deded7;
    border-radius: 13px;
    background: #fff;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
  }

  .column-cards {
    display: grid;
    align-content: start;
    gap: 10px;
    min-height: 260px;
  }

  .empty-column {
    display: grid;
    min-height: 110px;
    margin: 0;
    padding: 18px;
    place-items: center;
    border: 1px dashed #d1d1c9;
    border-radius: 5px;
    color: #888b84;
    font-size: 12px;
    text-align: center;
  }

  .board-message {
    padding: 38px 24px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: #fff;
    color: var(--muted);
    text-align: center;
  }

  .board-message button {
    padding: 10px 14px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    cursor: pointer;
  }

  .application-form {
    display: grid;
    gap: 18px;
  }

  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }

  .cancel-button {
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }

  @media (max-width: 650px) {
    .applications-page {
      width: calc(100% - 36px);
      padding-top: 38px;
    }

    .page-heading {
      align-items: flex-start;
      flex-direction: column;
    }

    .board-scroll {
      margin-right: -18px;
      padding: 12px;
      border-right: 0;
      border-radius: 6px 0 0 6px;
    }

    .board-column {
      width: min(260px, calc(100vw - 72px));
      flex-basis: min(260px, calc(100vw - 72px));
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
