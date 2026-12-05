<script lang="ts">
  import { push } from 'svelte-spa-router';
  import HeaderNav from '../lib/components/navigation/HeaderNav.svelte';
  import { toast } from '../lib/toast';

  type RelatedEvent = { _id: string; title: string; startsAt: string };
  type RelatedNote = { _id: string; body: string; createdAt: string };
  type Application = {
    _id: string;
    company: string;
    jobTitle: string;
    status?: string;
    priority?: string;
    location?: string | null;
    workArrangement?: string | null;
    postingUrl?: string | null;
    description?: string | null;
    dateApplied?: string | null;
    nextAction?: string | null;
    nextActionAt?: string | null;
    related?: { events?: RelatedEvent[]; notes?: RelatedNote[] };
  };

  let { params = {} }: { params?: Record<string, string> } = $props();
  let application = $state<Application | null>(null);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let loadedId = '';

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

  async function loadApplication(id: string) {
    loadedId = id;
    isLoading = true;
    hasLoadError = false;
    application = null;

    try {
      const response = await fetch(`${baseUrl()}/applications/${encodeURIComponent(id)}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error(`Application request failed (${response.status})`);

      const result = (await response.json()) as { data: Application };
      application = result.data;
    } catch (error) {
      hasLoadError = true;
      toast.error('We could not load this application. Please try again.');
      console.error('Failed to load application details:', error);
    } finally {
      if (loadedId === id) isLoading = false;
    }
  }

  $effect(() => {
    const id = params.id;
    if (id && id !== loadedId) void loadApplication(id);
  });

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
</script>

<svelte:head>
  <title>{application ? `${application.company} — JobTrack` : 'Application — JobTrack'}</title>
</svelte:head>

<HeaderNav onNavigate={navigate} />

<main class="details-page">
  <button class="back-link" type="button" onclick={() => navigate('/applications')}>
    ← All applications
  </button>

  {#if isLoading}
    <p class="status-panel" role="status">Loading application…</p>
  {:else if hasLoadError}
    <section class="status-panel" role="alert">
      <p>Application details could not be loaded.</p>
      <button type="button" onclick={() => params.id && loadApplication(params.id)}>Try again</button>
    </section>
  {:else if application}
    <section class="application-heading">
      <div class="company-mark" aria-hidden="true">{application.company.slice(0, 1).toUpperCase()}</div>
      <div>
        <p class="eyebrow"><span></span> Application details</p>
        <h1>{application.jobTitle}</h1>
        <p class="company-name">{application.company}</p>
      </div>
      <span class="status">{application.status ?? 'wishlist'}</span>
    </section>

    <div class="details-grid">
      <section class="panel">
        <h2>Opportunity</h2>
        <dl>
          <div><dt>Location</dt><dd>{application.location || 'Not set'}</dd></div>
          <div><dt>Work arrangement</dt><dd>{application.workArrangement || 'Not set'}</dd></div>
          <div><dt>Priority</dt><dd>{application.priority || 'Not set'}</dd></div>
          <div><dt>Date applied</dt><dd>{formatDate(application.dateApplied)}</dd></div>
          <div><dt>Next action</dt><dd>{application.nextAction || 'No next action'}</dd></div>
          <div><dt>Action date</dt><dd>{formatDate(application.nextActionAt)}</dd></div>
        </dl>
        {#if application.postingUrl}
          <a class="posting-link" href={application.postingUrl} target="_blank" rel="noreferrer">View job posting ↗</a>
        {/if}
      </section>

      <section class="panel">
        <h2>Description</h2>
        <p class="description">{application.description || 'No description added.'}</p>
      </section>

      <section class="panel related-panel">
        <h2>Upcoming events</h2>
        {#if application.related?.events?.length}
          <ul>
            {#each application.related.events as event (event._id)}
              <li><strong>{event.title}</strong><span>{formatDate(event.startsAt)}</span></li>
            {/each}
          </ul>
        {:else}
          <p class="muted">No events linked to this application.</p>
        {/if}
      </section>

      <section class="panel related-panel">
        <h2>Notes</h2>
        {#if application.related?.notes?.length}
          <ul>
            {#each application.related.notes as note (note._id)}
              <li><span>{note.body}</span><small>{formatDate(note.createdAt)}</small></li>
            {/each}
          </ul>
        {:else}
          <p class="muted">No notes added yet.</p>
        {/if}
      </section>
    </div>
  {/if}
</main>

<style>
  .details-page { width: min(1050px, calc(100% - 64px)); margin: 0 auto; padding: 40px 0 100px; }
  .back-link { padding: 0; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
  .back-link:hover { color: var(--accent); }
  .application-heading { display: flex; align-items: center; gap: 20px; margin: 38px 0 32px; }
  .company-mark { display: grid; place-items: center; flex: 0 0 66px; height: 66px; border-radius: 50%; background: var(--cream); color: var(--green); font-size: 24px; font-weight: 700; }
  .eyebrow { display: flex; align-items: center; gap: 10px; margin: 0 0 12px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
  .eyebrow span { width: 28px; height: 1px; background: var(--accent); }
  h1 { margin: 0; font: 600 clamp(34px, 5vw, 52px)/1.08 'Manrope', sans-serif; letter-spacing: -2px; }
  .company-name { margin: 8px 0 0; color: var(--muted); }
  .status { margin-left: auto; padding: 8px 12px; border-radius: 20px; background: var(--cream); color: var(--green); font-size: 12px; text-transform: capitalize; }
  .details-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .panel, .status-panel { padding: 24px; border: 1px solid var(--line); border-radius: 5px; background: #fff; }
  .panel h2 { margin: 0 0 20px; font: 600 19px 'Manrope', sans-serif; letter-spacing: -.5px; }
  dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; margin: 0; }
  dt, .muted { color: var(--muted); font-size: 12px; }
  dd { margin: 5px 0 0; font-size: 14px; }
  .description { color: var(--muted); line-height: 1.7; white-space: pre-wrap; }
  .posting-link { display: inline-block; margin-top: 20px; color: var(--accent-dark); font-size: 13px; font-weight: 700; }
  ul { display: grid; gap: 14px; margin: 0; padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; gap: 16px; font-size: 13px; }
  li span, li small { color: var(--muted); }
  .related-panel { min-height: 150px; }
  .status-panel { margin-top: 28px; text-align: center; color: var(--muted); }
  .status-panel button { padding: 10px 14px; border: 1px solid var(--line); border-radius: 3px; background: transparent; cursor: pointer; }
  @media (max-width: 700px) {
    .details-page { width: calc(100% - 36px); padding-top: 30px; }
    .application-heading { align-items: flex-start; flex-wrap: wrap; }
    .status { margin-left: 0; }
    .details-grid, dl { grid-template-columns: 1fr; }
  }
</style>
