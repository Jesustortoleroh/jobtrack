<script lang="ts">
  import { push } from 'svelte-spa-router';
  import ApplicationForm from '../components/ApplicationForm.svelte';
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import EventForm from '../../events/components/EventForm.svelte';
  import HeaderNav from '../../../lib/components/navigation/HeaderNav.svelte';
  import {
    saveApplication,
    type Application as ApplicationRecord,
    type ApplicationPayload,
  } from '../applications';
  import { deleteEvent, saveEvent, type EventSubmission, type JobEvent } from '../../events/events';
  import { toast } from '../../../lib/toast';

  type RelatedNote = { _id: string; body: string; createdAt: string };
  type Application = ApplicationRecord & {
    related?: { events?: JobEvent[]; notes?: RelatedNote[] };
  };

  let { params = {} }: { params?: Record<string, string> } = $props();
  let application = $state<Application | null>(null);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let loadedId = '';
  let isEditDialogOpen = $state(false);
  let isSaving = $state(false);
  let isEventDialogOpen = $state(false);
  let isSavingEvent = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isDeletingEvent = $state(false);
  let selectedEvent = $state<JobEvent | null>(null);
  let eventToDelete = $state<JobEvent | null>(null);
  let eventFormKey = $state(0);
  // Changing this remounts the form so it always starts from the saved values.
  let editFormKey = $state(0);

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

  function openEditDialog() {
    editFormKey += 1;
    isEditDialogOpen = true;
  }

  function openCreateEventDialog() {
    selectedEvent = null;
    eventFormKey += 1;
    isEventDialogOpen = true;
  }

  function openEditEventDialog(event: JobEvent) {
    selectedEvent = event;
    eventFormKey += 1;
    isEventDialogOpen = true;
  }

  function updateRelatedEvents(events: JobEvent[]) {
    if (!application) return;
    application = {
      ...application,
      related: { ...application.related, events },
    };
  }

  async function saveApplicationEvent(submission: EventSubmission) {
    if (!application) return;
    isSavingEvent = true;
    try {
      const saved = await saveEvent(
        application._id,
        submission.payload,
        selectedEvent?._id,
      );
      const events = application.related?.events ?? [];
      updateRelatedEvents(
        (selectedEvent ? events.map((event) => (event._id === saved._id ? saved : event)) : [...events, saved])
          .sort((first, second) => new Date(first.startsAt).getTime() - new Date(second.startsAt).getTime()),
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
    if (!eventToDelete || !application) return;
    isDeletingEvent = true;
    try {
      await deleteEvent(eventToDelete._id);
      updateRelatedEvents(
        (application.related?.events ?? []).filter((event) => event._id !== eventToDelete?._id),
      );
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

  async function updateApplication(payload: ApplicationPayload) {
    if (!application) return;
    isSaving = true;

    try {
      const saved = await saveApplication(payload, application._id);
      // The update response has no related events/notes, so keep the ones already loaded.
      application = { ...application, ...saved };
      isEditDialogOpen = false;
      toast.success('Application updated.');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'We could not save your changes. Please try again.',
      );
      console.error('Failed to update application:', error);
    } finally {
      isSaving = false;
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
      <div class="heading-actions">
        <span class="status">{application.status ?? 'wishlist'}</span>
        <button class="secondary-button" type="button" onclick={openEditDialog}>Edit</button>
      </div>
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
        <div class="related-heading">
          <h2>Upcoming events</h2>
          <button class="text-button" type="button" onclick={openCreateEventDialog}>+ Add event</button>
        </div>
        {#if application.related?.events?.length}
          <ul>
            {#each application.related.events as event (event._id)}
              <li class="event-item">
                <div class="event-copy">
                  <strong>{event.title}</strong>
                  <span>{event.type.replaceAll('_', ' ')} · {formatDate(event.startsAt)}</span>
                </div>
                <div class="event-actions">
                  <button class="text-button" type="button" onclick={() => openEditEventDialog(event)}>Edit</button>
                  <button class="text-button delete-link" type="button" onclick={() => { eventToDelete = event; isDeleteDialogOpen = true; }}>Delete</button>
                </div>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="muted">No events linked to this application yet.</p>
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

<Dialog
  id="edit-application"
  title="Edit application"
  description={application ? `${application.company} — ${application.jobTitle}` : undefined}
  bind:open={isEditDialogOpen}
  closeOnBackdrop={!isSaving}
  closeOnEscape={!isSaving}
>
  {#key editFormKey}
    {#if application}
      <ApplicationForm
        id="edit-application-form"
        initial={application}
        submitting={isSaving}
        onsubmit={updateApplication}
      />
    {/if}
  {/key}

  {#snippet footer()}
    <div class="dialog-actions">
      <button
        class="secondary-button"
        type="button"
        onclick={() => (isEditDialogOpen = false)}
        disabled={isSaving}
      >
        Cancel
      </button>
      <button class="primary-button" type="submit" form="edit-application-form" disabled={isSaving}>
        {isSaving ? 'Saving…' : 'Save changes'}
      </button>
    </div>
  {/snippet}
</Dialog>

<Dialog
  id="application-event-form"
  title={selectedEvent ? 'Edit event' : 'Add event'}
  description={application ? `${application.company} — ${application.jobTitle}` : undefined}
  bind:open={isEventDialogOpen}
  closeOnBackdrop={!isSavingEvent}
  closeOnEscape={!isSavingEvent}
>
  {#key eventFormKey}
    {#if application}
      <EventForm
        id="application-event"
        initial={selectedEvent}
        applicationId={application._id}
        applicationLabel={`${application.company} — ${application.jobTitle}`}
        submitting={isSavingEvent}
        onsubmit={saveApplicationEvent}
      />
    {/if}
  {/key}

  {#snippet footer()}
    <div class="dialog-actions">
      <button class="secondary-button" type="button" onclick={() => (isEventDialogOpen = false)} disabled={isSavingEvent}>
        Cancel
      </button>
      <button class="primary-button" type="submit" form="application-event" disabled={isSavingEvent}>
        {isSavingEvent ? 'Saving…' : selectedEvent ? 'Save changes' : 'Add event'}
      </button>
    </div>
  {/snippet}
</Dialog>

<Dialog
  id="delete-application-event"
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
  .details-page { width: min(1050px, calc(100% - 64px)); margin: 0 auto; padding: 40px 0 100px; }
  .back-link { padding: 0; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
  .back-link:hover { color: var(--accent); }
  .application-heading { display: flex; align-items: center; gap: 20px; margin: 38px 0 32px; }
  .company-mark { display: grid; place-items: center; flex: 0 0 66px; height: 66px; border-radius: 50%; background: var(--cream); color: var(--green); font-size: 24px; font-weight: 700; }
  .eyebrow { display: flex; align-items: center; gap: 10px; margin: 0 0 12px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
  .eyebrow span { width: 28px; height: 1px; background: var(--accent); }
  h1 { margin: 0; font: 600 clamp(34px, 5vw, 52px)/1.08 'Manrope', sans-serif; letter-spacing: -2px; }
  .company-name { margin: 8px 0 0; color: var(--muted); }
  .heading-actions { display: flex; align-items: center; gap: 12px; margin-left: auto; }
  .related-heading { display: flex; align-items: start; justify-content: space-between; gap: 12px; }
  .related-heading h2 { margin-bottom: 20px; }
  .text-button { padding: 2px 0; border: 0; border-bottom: 1px solid currentColor; background: none; color: var(--green); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; }
  .text-button:hover { color: var(--accent-dark); }
  .delete-link, .delete-button { color: #8c321e; }
  .event-copy { display: grid; gap: 5px; }
  .event-copy span { color: var(--muted); font-size: 12px; text-transform: capitalize; }
  .event-actions { display: flex; align-items: center; gap: 12px; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }
  .delete-confirmation { margin: 0; color: var(--muted); line-height: 1.5; }
  .secondary-button, .primary-button { min-height: 40px; padding: 0 16px; border-radius: 3px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .secondary-button { border: 1px solid var(--line); background: #fff; color: var(--ink); }
  .secondary-button:hover:not(:disabled) { border-color: var(--accent); color: var(--accent-dark); }
  .primary-button { border: 0; background: var(--accent); color: #fff; }
  .primary-button:hover:not(:disabled) { background: var(--accent-dark); }
  .secondary-button:disabled, .primary-button:disabled { cursor: wait; opacity: .6; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }
  .status { padding: 8px 12px; border-radius: 20px; background: var(--cream); color: var(--green); font-size: 12px; text-transform: capitalize; }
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
    .heading-actions { flex-wrap: wrap; margin-left: 0; }
    .details-grid, dl { grid-template-columns: 1fr; }
    .related-heading { align-items: flex-start; }
  }
</style>
