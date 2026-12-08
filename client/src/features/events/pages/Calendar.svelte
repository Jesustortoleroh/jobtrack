<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import type { Application } from '../../applications/applications';
  import { fetchApplications } from '../../applications/applications';
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import EventForm from '../components/EventForm.svelte';
  import HeaderNav from '../../../lib/components/navigation/HeaderNav.svelte';
  import { toast } from '../../../lib/toast';
  import { deleteEvent, fetchEvents, saveEvent, type EventSubmission, type JobEvent } from '../events';

  let events = $state<JobEvent[]>([]);
  let applications = $state<Application[]>([]);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let isEventDialogOpen = $state(false);
  let isSavingEvent = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isDeletingEvent = $state(false);
  let selectedEvent = $state<JobEvent | null>(null);
  let eventToDelete = $state<JobEvent | null>(null);
  let eventFormKey = $state(0);

  async function loadCalendar() {
    isLoading = true;
    hasLoadError = false;
    try {
      [events, applications] = await Promise.all([fetchEvents(), fetchApplications()]);
    } catch (error) {
      hasLoadError = true;
      toast.error('We could not load your calendar. Please try again.');
      console.error('Failed to load calendar:', error);
    } finally {
      isLoading = false;
    }
  }

  function openCreateDialog() {
    selectedEvent = null;
    eventFormKey += 1;
    isEventDialogOpen = true;
  }

  function openEditDialog(event: JobEvent) {
    selectedEvent = event;
    eventFormKey += 1;
    isEventDialogOpen = true;
  }

  function openDeleteDialog(event: JobEvent) {
    eventToDelete = event;
    isDeleteDialogOpen = true;
  }

  async function submitEvent(submission: EventSubmission) {
    isSavingEvent = true;
    try {
      const saved = await saveEvent(
        submission.applicationId,
        submission.payload,
        selectedEvent?._id,
      );
      events = selectedEvent
        ? events.map((event) => (event._id === saved._id ? saved : event))
        : [...events, saved];
      events = [...events].sort(
        (first, second) => new Date(first.startsAt).getTime() - new Date(second.startsAt).getTime(),
      );
      isEventDialogOpen = false;
      toast.success(selectedEvent ? 'Event updated.' : 'Event added.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not save this event.');
      console.error('Failed to save event:', error);
    } finally {
      isSavingEvent = false;
    }
  }

  async function confirmDeleteEvent() {
    if (!eventToDelete) return;
    isDeletingEvent = true;
    try {
      await deleteEvent(eventToDelete._id);
      events = events.filter((event) => event._id !== eventToDelete?._id);
      eventToDelete = null;
      isDeleteDialogOpen = false;
      toast.success('Event deleted.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not delete this event.');
      console.error('Failed to delete event:', error);
    } finally {
      isDeletingEvent = false;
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

  onMount(loadCalendar);
</script>

<svelte:head>
  <title>Calendar — JobTrack</title>
</svelte:head>

<HeaderNav onNavigate={navigate} />

<main class="calendar-page">
  <div class="page-heading">
    <div>
      <p class="eyebrow"><span></span> Your schedule</p>
      <h1>Calendar</h1>
      <p class="lede">Interviews, deadlines, and follow-ups coming up.</p>
    </div>
    <button class="primary-button" type="button" onclick={openCreateDialog} disabled={!applications.length}>
      + Add event
    </button>
  </div>

  {#if isLoading}
    <p class="status-panel" role="status">Loading your calendar…</p>
  {:else if hasLoadError}
    <section class="status-panel" role="alert">
      <p>Your calendar could not be loaded.</p>
      <button type="button" onclick={loadCalendar}>Try again</button>
    </section>
  {:else if !applications.length}
    <section class="status-panel empty-state">
      <h2>Add an application first</h2>
      <p>Events are linked to an application so you can keep every interview in context.</p>
      <button type="button" onclick={() => navigate('/applications')}>View applications</button>
    </section>
  {:else if events.length}
    <ol class="event-list">
      {#each events as event (event._id)}
        {@const application = applications.find((item) => item._id === event.applicationId)}
        <li>
          <div class="event-time">{formatDate(event.startsAt)}</div>
          <div class="event-info">
            <strong>{event.title}</strong>
            <span>{event.type.replaceAll('_', ' ')}</span>
            {#if application}
              <small>{application.company} · {application.jobTitle}</small>
            {/if}
          </div>
          {#if event.applicationId}
            <button type="button" onclick={() => navigate(`/applications/${encodeURIComponent(event.applicationId!)}`)}>
              View application ↗
            </button>
          {/if}
          <div class="event-actions">
            <button type="button" class="secondary-button" onclick={() => openEditDialog(event)}>Edit</button>
            <button type="button" class="delete-button" onclick={() => openDeleteDialog(event)}>Delete</button>
          </div>
        </li>
      {/each}
    </ol>
  {:else}
    <section class="status-panel empty-state">
      <h2>No upcoming events</h2>
      <p>Your scheduled interviews and reminders will appear here.</p>
      <button type="button" onclick={openCreateDialog}>Schedule an event</button>
    </section>
  {/if}
</main>

<Dialog
  id="event-form"
  title={selectedEvent ? 'Edit event' : 'Add event'}
  description="Keep interviews, assessments, and follow-ups linked to an application."
  bind:open={isEventDialogOpen}
  closeOnBackdrop={!isSavingEvent}
  closeOnEscape={!isSavingEvent}
>
  {#key eventFormKey}
    <EventForm
      id="calendar-event-form"
      initial={selectedEvent}
      applications={applications}
      lockApplication={Boolean(selectedEvent)}
      submitting={isSavingEvent}
      onsubmit={submitEvent}
    />
  {/key}

  {#snippet footer()}
    <div class="dialog-actions">
      <button class="secondary-button" type="button" onclick={() => (isEventDialogOpen = false)} disabled={isSavingEvent}>
        Cancel
      </button>
      <button class="primary-button" type="submit" form="calendar-event-form" disabled={isSavingEvent}>
        {isSavingEvent ? 'Saving…' : selectedEvent ? 'Save changes' : 'Add event'}
      </button>
    </div>
  {/snippet}
</Dialog>

<Dialog
  id="delete-event"
  title="Delete event?"
  description={eventToDelete ? `${eventToDelete.title} will be permanently removed.` : undefined}
  bind:open={isDeleteDialogOpen}
  closeOnBackdrop={!isDeletingEvent}
  closeOnEscape={!isDeletingEvent}
>
  <p class="delete-confirmation">This action cannot be undone.</p>
  {#snippet footer()}
    <div class="dialog-actions">
      <button class="secondary-button" type="button" onclick={() => (isDeleteDialogOpen = false)} disabled={isDeletingEvent}>
        Cancel
      </button>
      <button class="delete-button" type="button" onclick={confirmDeleteEvent} disabled={isDeletingEvent}>
        {isDeletingEvent ? 'Deleting…' : 'Delete event'}
      </button>
    </div>
  {/snippet}
</Dialog>

<style>
  .calendar-page { width: min(1050px, calc(100% - 64px)); margin: 0 auto; padding: 54px 0 100px; }
  .page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 32px; }
  .eyebrow { display: flex; align-items: center; gap: 10px; margin: 0 0 16px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
  .eyebrow span { width: 28px; height: 1px; background: var(--accent); }
  h1 { margin: 0; font: 600 clamp(38px, 5vw, 58px)/1.05 'Manrope', sans-serif; letter-spacing: -2px; }
  .lede { margin: 12px 0 0; color: var(--muted); line-height: 1.6; }
  .primary-button, .secondary-button, .delete-button { min-height: 40px; padding: 0 14px; border-radius: 3px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
  .primary-button { border: 0; background: var(--accent); color: #fff; }
  .primary-button:hover:not(:disabled) { background: var(--accent-dark); }
  .primary-button:disabled, .secondary-button:disabled, .delete-button:disabled { cursor: not-allowed; opacity: .6; }
  .secondary-button { border: 1px solid var(--line); background: #fff; color: var(--ink); }
  .delete-button { border: 1px solid #d5aaa0; background: #fff; color: #8c321e; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }
  .status-panel { padding: 32px; border: 1px solid var(--line); border-radius: 5px; background: #fff; color: var(--muted); text-align: center; }
  .status-panel button { margin-top: 12px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 3px; background: transparent; cursor: pointer; }
  .empty-state h2 { color: var(--ink); }
  .empty-state p { line-height: 1.5; }
  .event-list { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
  .event-list li { display: flex; align-items: center; gap: 20px; padding: 18px; border: 1px solid var(--line); border-radius: 5px; background: #fff; }
  .event-time { width: 220px; color: var(--muted); font-size: 12px; }
  .event-info { display: grid; flex: 1; gap: 6px; }
  .event-info span, .event-info small { color: var(--muted); font-size: 12px; text-transform: capitalize; }
  .event-list li > button { padding: 9px 12px; border: 0; background: var(--cream); color: var(--green); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
  .event-actions { display: flex; gap: 8px; }
  .event-actions button { min-height: 34px; padding: 0 10px; }
  .delete-confirmation { margin: 0; color: var(--muted); line-height: 1.5; }
  @media (max-width: 700px) {
    .calendar-page { width: calc(100% - 36px); padding-top: 38px; }
    .page-heading { align-items: flex-start; flex-direction: column; }
    .event-list li { align-items: flex-start; flex-direction: column; gap: 10px; }
    .event-time { width: auto; }
    .event-actions { width: 100%; }
  }
</style>
