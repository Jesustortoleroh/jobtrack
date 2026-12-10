<script lang="ts">
  import { push } from 'svelte-spa-router';
  import { fetchApplications, type Application } from '../../applications/applications';
  import { fetchEvents, type EventType, type JobEvent } from '../events';

  let { onNavigate = (path: string) => void push(path) }: {
    onNavigate?: (path: string) => void;
  } = $props();

  let events = $state<JobEvent[]>([]);
  let applications = $state<Application[]>([]);
  let isLoading = $state(true);
  let loadError = $state('');
  let applicationLoadError = $state('');
  let reloadKey = $state(0);
  let now = $state(Date.now());

  const upcomingEvents = $derived.by(() =>
    events
      .filter((event) => {
        const startsAt = new Date(event.startsAt).getTime();
        return Number.isFinite(startsAt) && startsAt > now;
      })
      .sort(
        (first, second) =>
          new Date(first.startsAt).getTime() - new Date(second.startsAt).getTime(),
      )
      .slice(0, 5),
  );

  const eventTypeLabels: Record<EventType, string> = {
    phone_screen: 'Phone screen',
    interview: 'Interview',
    assessment: 'Assessment',
    follow_up: 'Follow-up',
    other: 'Other',
  };

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(value));
  }

  async function loadEvents() {
    isLoading = true;
    loadError = '';
    applicationLoadError = '';

    const [eventsResult, applicationsResult] = await Promise.allSettled([
      fetchEvents(),
      fetchApplications(),
    ]);

    if (eventsResult.status === 'rejected') {
      loadError =
        eventsResult.reason instanceof Error
          ? eventsResult.reason.message
          : 'We could not load upcoming events.';
      console.error('Failed to load upcoming events:', eventsResult.reason);
    } else {
      events = eventsResult.value;
      now = Date.now();
    }

    if (applicationsResult.status === 'rejected') {
      applicationLoadError = 'Company details could not be loaded.';
      console.error('Failed to load applications for upcoming events:', applicationsResult.reason);
    } else {
      applications = applicationsResult.value;
    }

    isLoading = false;
  }

  $effect(() => {
    reloadKey;
    void loadEvents();
  });
</script>

<article class="panel">
  <div class="panel-heading">
    <div>
      <p class="eyebrow"><span></span> Calendar</p>
      <h2>Coming up</h2>
    </div>
    <button class="link-button" type="button" onclick={() => onNavigate('/calendar')}>
      View calendar ↗
    </button>
  </div>

  {#if isLoading}
    <p class="status" role="status">Loading upcoming events…</p>
  {:else if loadError}
    <div class="status error" role="alert">
      <p>{loadError}</p>
      <button class="link-button" type="button" onclick={() => (reloadKey += 1)}>Try again</button>
    </div>
  {:else if upcomingEvents.length}
    {#if applicationLoadError}
      <p class="company-error" role="status">{applicationLoadError}</p>
    {/if}
    <ol class="event-list">
      {#each upcomingEvents as event (event._id)}
        {@const application = applications.find((item) => item._id === event.applicationId)}
        <li class="event-row">
          <span class="event-badge">{eventTypeLabels[event.type]}</span>
          <div class="event-details">
            <strong>{event.title}</strong>
            <time datetime={event.startsAt}>{formatDate(event.startsAt)}</time>
            {#if application}
              <span class="company">{application.company}</span>
            {/if}
          </div>
        </li>
      {/each}
    </ol>
  {:else}
    <div class="empty">
      {#if applicationLoadError}
        <p class="company-error" role="status">{applicationLoadError}</p>
      {/if}
      <strong>No upcoming events. Time to apply!</strong>
      <a href="/applications" onclick={(event) => { event.preventDefault(); onNavigate('/applications'); }}>
        Explore applications <span aria-hidden="true">↗</span>
      </a>
    </div>
  {/if}
</article>

<style>
  .panel {
    min-width: 0;
    padding: 28px;
    border: 1px solid var(--line);
    background: #fbfbf8;
  }

  .panel-heading {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: 15px;
    margin-bottom: 27px;
  }

  .eyebrow {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 12px;
    color: var(--muted);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .eyebrow span {
    width: 20px;
    height: 1px;
    background: var(--accent);
  }

  h2 {
    margin: 0;
    font: 600 24px 'Manrope', sans-serif;
    letter-spacing: -1px;
  }

  .link-button {
    padding: 2px 0;
    border: 0;
    border-bottom: 1px solid var(--ink);
    background: none;
    color: var(--ink);
    cursor: pointer;
    font-size: 11px;
    white-space: nowrap;
  }

  .link-button:hover,
  .empty a:hover {
    color: var(--accent-dark);
  }

  .event-list {
    display: grid;
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line);
    list-style: none;
  }

  .event-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 15px 0;
    border-bottom: 1px solid var(--line);
  }

  .event-badge {
    flex: 0 0 auto;
    padding: 5px 8px;
    border-radius: 999px;
    background: #f4e9e4;
    color: var(--accent-dark);
    font-size: 10px;
    font-weight: 700;
  }

  .event-details {
    display: grid;
    min-width: 0;
    gap: 4px;
  }

  .event-details strong {
    overflow-wrap: anywhere;
    font-size: 13px;
  }

  .event-details time,
  .company,
  .company-error,
  .status {
    color: var(--muted);
    font-size: 11px;
  }

  .company-error {
    margin: -8px 0 15px;
  }

  .empty {
    display: grid;
    justify-items: start;
    gap: 10px;
    padding: 13px 0 4px;
  }

  .empty strong {
    font-size: 13px;
  }

  .empty a {
    color: var(--ink);
    font-size: 11px;
    font-weight: 700;
    text-decoration-color: var(--accent);
    text-underline-offset: 3px;
  }

  .status {
    margin: 0;
    line-height: 1.5;
  }

  .status.error p {
    margin: 0 0 10px;
  }

  @media (max-width: 600px) {
    .panel {
      padding: 21px 18px;
    }

    .panel-heading {
      gap: 10px;
    }

    .link-button {
      margin-top: 2px;
    }

    .event-row {
      gap: 9px;
    }
  }
</style>
