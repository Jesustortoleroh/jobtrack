<script lang="ts">
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import { toast } from '../../../lib/toast';
  import EventForm from './EventForm.svelte';
  import { deleteEvent, fetchEvents, saveEvent, type EventSubmission, type EventType, type JobEvent } from '../events';

  let {
    applicationId,
    applicationLabel = '',
  }: {
    applicationId: string;
    applicationLabel?: string;
  } = $props();

  let events = $state<JobEvent[]>([]);
  let isLoading = $state(true);
  let loadError = $state('');
  let reloadKey = $state(0);
  let isEventDialogOpen = $state(false);
  let isSavingEvent = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isDeletingEvent = $state(false);
  let selectedEvent = $state<JobEvent | null>(null);
  let eventToDelete = $state<JobEvent | null>(null);
  let eventFormKey = $state(0);
  let requestId = 0;

  const eventTypeLabels: Record<EventType, string> = {
    phone_screen: 'Phone screen',
    interview: 'Interview',
    assessment: 'Assessment',
    follow_up: 'Follow-up',
    other: 'Other',
  };

  function sortEvents(items: JobEvent[]) {
    return [...items].sort(
      (first, second) =>
        new Date(first.startsAt).getTime() - new Date(second.startsAt).getTime(),
    );
  }

  async function loadEvents(id: string) {
    const currentRequestId = ++requestId;
    isLoading = true;
    loadError = '';

    try {
      const allEvents = await fetchEvents();
      if (currentRequestId !== requestId) return;
      events = sortEvents(allEvents.filter((event) => event.applicationId === id));
    } catch (error) {
      if (currentRequestId !== requestId) return;
      loadError = error instanceof Error ? error.message : 'We could not load interviews.';
      console.error('Failed to load application events:', error);
    } finally {
      if (currentRequestId === requestId) isLoading = false;
    }
  }

  $effect(() => {
    const id = applicationId;
    reloadKey;
    void loadEvents(id);
  });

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
        applicationId,
        submission.payload,
        selectedEvent?._id,
      );
      requestId += 1;
      isLoading = false;
      events = sortEvents([
        ...events.filter((event) => event._id !== saved._id),
        saved,
      ].filter((event) => event.applicationId === applicationId));
      isEventDialogOpen = false;
      toast.success(selectedEvent ? 'Interview updated.' : 'Interview added.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not save this event.');
      console.error('Failed to save application event:', error);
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
      toast.success('Interview deleted.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not delete this event.');
      console.error('Failed to delete application event:', error);
    } finally {
      isDeletingEvent = false;
    }
  }

  function formatDate(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Date unavailable'
      : new Intl.DateTimeFormat(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }).format(date);
  }
</script>

<section class="panel interviews-panel" aria-labelledby="interviews-heading">
  <div class="panel-heading">
    <div>
      <p class="eyebrow"><span></span> Your schedule</p>
      <h2 id="interviews-heading">Interviews</h2>
    </div>
    <button class="primary-button" type="button" onclick={openCreateDialog}>
      + Add Interview
    </button>
  </div>

  {#if isLoading}
    <p class="status" role="status">Loading interviews…</p>
  {:else if loadError}
    <div class="status error" role="alert">
      <p>{loadError}</p>
      <button class="text-button" type="button" onclick={() => (reloadKey += 1)}>
        Try again
      </button>
    </div>
  {:else if events.length}
    <ol class="timeline">
      {#each events as event (event._id)}
        <li class="timeline-item">
          <div class="event-content">
            <div class="event-heading">
              <span class="event-badge">{eventTypeLabels[event.type]}</span>
              <time datetime={event.startsAt}>{formatDate(event.startsAt)}</time>
            </div>
            <h3>{event.title}</h3>
            <div class="event-actions">
              {#if event.meetingUrl}
                <a class="join-link" href={event.meetingUrl} target="_blank" rel="noopener noreferrer">
                  Join meeting ↗
                </a>
              {/if}
              <button class="text-button" type="button" onclick={() => openEditDialog(event)}>
                Edit
              </button>
              <button class="text-button delete-link" type="button" onclick={() => openDeleteDialog(event)}>
                Delete
              </button>
            </div>
          </div>
        </li>
      {/each}
    </ol>
  {:else}
    <div class="empty-state">
      <strong>No interviews scheduled yet.</strong>
      <p>Add an interview, assessment, or follow-up to keep it close to this application.</p>
    </div>
  {/if}
</section>

<Dialog
  id="application-interview-form"
  title={selectedEvent ? 'Edit event' : 'Add interview'}
  description={applicationLabel || 'Keep this event linked to the application.'}
  bind:open={isEventDialogOpen}
  closeOnBackdrop={!isSavingEvent}
  closeOnEscape={!isSavingEvent}
>
  {#key eventFormKey}
    <EventForm
      id="application-interview"
      initial={selectedEvent}
      {applicationId}
      {applicationLabel}
      submitting={isSavingEvent}
      onsubmit={submitEvent}
    />
  {/key}

  {#snippet footer()}
    <div class="dialog-actions">
      <button
        class="secondary-button"
        type="button"
        onclick={() => (isEventDialogOpen = false)}
        disabled={isSavingEvent}
      >
        Cancel
      </button>
      <button class="primary-button" type="submit" form="application-interview" disabled={isSavingEvent}>
        {isSavingEvent ? 'Saving…' : selectedEvent ? 'Save changes' : 'Add interview'}
      </button>
    </div>
  {/snippet}
</Dialog>

<Dialog
  id="delete-application-interview"
  title="Delete event?"
  description={eventToDelete ? `${eventToDelete.title} will be permanently removed.` : undefined}
  bind:open={isDeleteDialogOpen}
  closeOnBackdrop={!isDeletingEvent}
  closeOnEscape={!isDeletingEvent}
>
  <p class="delete-confirmation">This action cannot be undone.</p>
  {#snippet footer()}
    <div class="dialog-actions">
      <button
        class="secondary-button"
        type="button"
        onclick={() => (isDeleteDialogOpen = false)}
        disabled={isDeletingEvent}
      >
        Cancel
      </button>
      <button class="delete-button" type="button" onclick={confirmDeleteEvent} disabled={isDeletingEvent}>
        {isDeletingEvent ? 'Deleting…' : 'Delete event'}
      </button>
    </div>
  {/snippet}
</Dialog>

<style>
  .panel {
    min-width: 0;
    padding: 24px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: #fff;
  }

  .panel-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 24px;
  }

  .eyebrow {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 12px;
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

  h2 {
    margin: 0;
    font: 600 21px 'Manrope', sans-serif;
    letter-spacing: -0.5px;
  }

  .primary-button,
  .secondary-button,
  .delete-button {
    min-height: 38px;
    padding: 0 13px;
    border-radius: 3px;
    font: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .primary-button {
    border: 0;
    background: var(--accent);
    color: #fff;
  }

  .primary-button:hover:not(:disabled) {
    background: var(--accent-dark);
  }

  .secondary-button {
    border: 1px solid var(--line);
    background: #fff;
    color: var(--ink);
  }

  .delete-button {
    border: 1px solid #d5aaa0;
    background: #fff;
    color: #8c321e;
  }

  .primary-button:disabled,
  .secondary-button:disabled,
  .delete-button:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  .timeline {
    display: grid;
    gap: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .timeline-item {
    position: relative;
    display: flex;
    gap: 16px;
    padding: 0 0 22px 22px;
    border-left: 1px solid var(--line);
  }

  .timeline-item:last-child {
    padding-bottom: 0;
    border-left-color: transparent;
  }

  .timeline-item::before {
    position: absolute;
    top: 3px;
    left: -5px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--accent);
    content: '';
  }

  .event-content {
    display: grid;
    flex: 1;
    gap: 9px;
    min-width: 0;
  }

  .event-heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 9px 12px;
  }

  .event-badge {
    padding: 5px 8px;
    border-radius: 999px;
    background: #f4e9e4;
    color: var(--accent-dark);
    font-size: 10px;
    font-weight: 700;
    text-transform: capitalize;
  }

  time {
    color: var(--muted);
    font-size: 12px;
  }

  h3 {
    margin: 0;
    font: 600 15px 'Manrope', sans-serif;
    overflow-wrap: anywhere;
  }

  .event-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }

  .text-button,
  .join-link {
    padding: 2px 0;
    border: 0;
    border-bottom: 1px solid currentColor;
    background: none;
    color: var(--green);
    font: inherit;
    font-size: 11px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
  }

  .text-button:hover,
  .join-link:hover {
    color: var(--accent-dark);
  }

  .delete-link {
    color: #8c321e;
  }

  .empty-state,
  .status {
    color: var(--muted);
    font-size: 13px;
    line-height: 1.6;
  }

  .empty-state strong {
    color: var(--ink);
  }

  .empty-state p,
  .status p {
    margin: 5px 0 0;
  }

  .status {
    margin: 0;
  }

  .error .text-button {
    margin-top: 10px;
  }

  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }

  .delete-confirmation {
    margin: 0;
    color: var(--muted);
    line-height: 1.5;
  }

  @media (max-width: 600px) {
    .panel {
      padding: 19px;
    }

    .panel-heading {
      align-items: flex-start;
    }

    .timeline-item {
      padding-left: 17px;
    }
  }
</style>
