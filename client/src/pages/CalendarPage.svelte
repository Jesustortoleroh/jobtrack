<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import HeaderNav from '../lib/components/navigation/HeaderNav.svelte';
  import { toast } from '../lib/toast';

  type CalendarEvent = {
    _id: string;
    title: string;
    type?: string;
    startsAt: string;
    applicationId?: string;
  };

  let events = $state<CalendarEvent[]>([]);
  let isLoading = $state(true);
  let hasLoadError = $state(false);

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

  async function loadEvents() {
    isLoading = true;
    hasLoadError = false;
    try {
      const response = await fetch(`${baseUrl()}/events`, { credentials: 'include' });
      if (!response.ok) throw new Error(`Events request failed (${response.status})`);
      const result = (await response.json()) as { data: CalendarEvent[] };
      events = result.data;
    } catch (error) {
      hasLoadError = true;
      toast.error('We could not load your calendar. Please try again.');
      console.error('Failed to load calendar events:', error);
    } finally {
      isLoading = false;
    }
  }

  function navigate(path: string) {
    void push(path);
  }

  function formatDate(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Date unavailable'
      : new Intl.DateTimeFormat(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }).format(date);
  }

  onMount(loadEvents);
</script>

<svelte:head>
  <title>Calendar — JobTrack</title>
</svelte:head>

<HeaderNav onNavigate={navigate} />

<main class="calendar-page">
  <p class="eyebrow"><span></span> Your schedule</p>
  <h1>Calendar</h1>
  <p class="lede">Interviews, deadlines, and follow-ups coming up.</p>

  {#if isLoading}
    <p class="status-panel" role="status">Loading your calendar…</p>
  {:else if hasLoadError}
    <section class="status-panel" role="alert">
      <p>Your calendar could not be loaded.</p>
      <button type="button" onclick={loadEvents}>Try again</button>
    </section>
  {:else if events.length}
    <ol class="event-list">
      {#each events as event (event._id)}
        <li>
          <div class="event-time">{formatDate(event.startsAt)}</div>
          <div class="event-info">
            <strong>{event.title}</strong>
            <span>{event.type?.replaceAll('_', ' ') ?? 'Event'}</span>
          </div>
          {#if event.applicationId}
            <button type="button" onclick={() => navigate(`/applications/${encodeURIComponent(event.applicationId!)}`)}>
              View application ↗
            </button>
          {/if}
        </li>
      {/each}
    </ol>
  {:else}
    <section class="status-panel empty-state">
      <h2>No upcoming events</h2>
      <p>Your scheduled interviews and reminders will appear here.</p>
    </section>
  {/if}
</main>

<style>
  .calendar-page { width: min(1050px, calc(100% - 64px)); margin: 0 auto; padding: 54px 0 100px; }
  .eyebrow { display: flex; align-items: center; gap: 10px; margin: 0 0 16px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
  .eyebrow span { width: 28px; height: 1px; background: var(--accent); }
  h1 { margin: 0; font: 600 clamp(38px, 5vw, 58px)/1.05 'Manrope', sans-serif; letter-spacing: -2px; }
  .lede { margin: 12px 0 32px; color: var(--muted); line-height: 1.6; }
  .status-panel { padding: 32px; border: 1px solid var(--line); border-radius: 5px; background: #fff; color: var(--muted); text-align: center; }
  .status-panel button { padding: 10px 14px; border: 1px solid var(--line); border-radius: 3px; background: transparent; cursor: pointer; }
  .empty-state h2 { color: var(--ink); }
  .event-list { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
  .event-list li { display: flex; align-items: center; gap: 20px; padding: 18px; border: 1px solid var(--line); border-radius: 5px; background: #fff; }
  .event-time { width: 220px; color: var(--muted); font-size: 12px; }
  .event-info { display: grid; flex: 1; gap: 6px; }
  .event-info span { color: var(--muted); font-size: 12px; text-transform: capitalize; }
  .event-list button { padding: 9px 12px; border: 0; background: var(--cream); color: var(--green); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
  @media (max-width: 700px) {
    .calendar-page { width: calc(100% - 36px); padding-top: 38px; }
    .event-list li { align-items: flex-start; flex-direction: column; gap: 10px; }
    .event-time { width: auto; }
  }
</style>
