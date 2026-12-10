<script lang="ts">
  import { push } from 'svelte-spa-router';
  import ApplicationForm from '../components/ApplicationForm.svelte';
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import ApplicationInterviewsPanel from '../../events/components/ApplicationInterviewsPanel.svelte';
  import NotesList from '../../notes/components/NotesList.svelte';
  import AssociatedContacts from '../../contacts/components/AssociatedContacts.svelte';
  import HeaderNav from '../../../lib/components/navigation/HeaderNav.svelte';
  import { fetchContacts, type Contact } from '../../contacts/contacts';
  import {
    saveApplication,
    type Application as ApplicationRecord,
    type ApplicationPayload,
  } from '../applications';
  import { toast } from '../../../lib/toast';

  type Application = ApplicationRecord & {
    related?: { contacts?: Contact[] };
  };

  let { params = {} }: { params?: Record<string, string> } = $props();
  let application = $state<Application | null>(null);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let allContacts = $state<Contact[]>([]);
  let associatedContacts = $state<Contact[]>([]);
  let isLoadingContacts = $state(false);
  let contactsLoadError = $state('');
  let contactsRequestId = 0;
  let loadedId = '';
  let isEditDialogOpen = $state(false);
  let isSaving = $state(false);
  // Changing this remounts the form so it always starts from the saved values.
  let editFormKey = $state(0);

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

  async function loadApplication(id: string) {
    loadedId = id;
    contactsRequestId += 1;
    isLoading = true;
    hasLoadError = false;
    application = null;
    allContacts = [];
    associatedContacts = [];
    isLoadingContacts = false;
    contactsLoadError = '';

    try {
      const response = await fetch(`${baseUrl()}/applications/${encodeURIComponent(id)}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error(`Application request failed (${response.status})`);

      const result = (await response.json()) as { data: Application };
      if (loadedId !== id) return;
      application = result.data;
      void loadContactsForApplication(id, result.data);
    } catch (error) {
      if (loadedId !== id) return;
      hasLoadError = true;
      toast.error('We could not load this application. Please try again.');
      console.error('Failed to load application details:', error);
    } finally {
      if (loadedId === id) isLoading = false;
    }
  }

  async function loadContactsForApplication(id: string, record: Application) {
    const requestId = ++contactsRequestId;
    isLoadingContacts = true;
    contactsLoadError = '';
    allContacts = [];
    associatedContacts = record.related?.contacts ?? [];

    try {
      const contacts = await fetchContacts();
      if (requestId !== contactsRequestId) return;
      allContacts = contacts;
      if (!record.related?.contacts) {
        associatedContacts = contacts.filter((contact) =>
          contact.applicationIds?.includes(id),
        );
      }
    } catch (error) {
      if (requestId !== contactsRequestId) return;
      contactsLoadError =
        error instanceof Error ? error.message : 'We could not load associated contacts.';
      console.error('Failed to load contacts for application:', error);
    } finally {
      if (requestId === contactsRequestId) isLoadingContacts = false;
    }
  }

  async function retryLoadingContacts() {
    if (!application) return;
    await loadContactsForApplication(application._id, application);
  }

  $effect(() => {
    const id = params.id;
    if (id && id !== loadedId) void loadApplication(id);
  });

  function openEditDialog() {
    editFormKey += 1;
    isEditDialogOpen = true;
  }

  async function updateApplication(payload: ApplicationPayload) {
    if (!application) return;
    isSaving = true;

    try {
      const saved = await saveApplication(payload, application._id);
      // The update response contains only the application fields, so preserve loaded detail data.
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

      <AssociatedContacts
        applicationId={application._id}
        bind:associatedContacts
        {allContacts}
        {isLoadingContacts}
        {contactsLoadError}
        onRetryContacts={retryLoadingContacts}
      />

      <ApplicationInterviewsPanel
        applicationId={application._id}
        applicationLabel={`${application.company} — ${application.jobTitle}`}
      />

      <NotesList applicationId={application._id} />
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
  .dialog-actions { display: flex; justify-content: flex-end; gap: 10px; }
  .secondary-button, .primary-button { min-height: 40px; padding: 0 16px; border-radius: 3px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .secondary-button { border: 1px solid var(--line); background: #fff; color: var(--ink); }
  .secondary-button:hover:not(:disabled) { border-color: var(--accent); color: var(--accent-dark); }
  .primary-button { border: 0; background: var(--accent); color: #fff; }
  .primary-button:hover:not(:disabled) { background: var(--accent-dark); }
  .secondary-button:disabled, .primary-button:disabled { cursor: wait; opacity: .6; }
  .status { padding: 8px 12px; border-radius: 20px; background: var(--cream); color: var(--green); font-size: 12px; text-transform: capitalize; }
  .details-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .panel, .status-panel { padding: 24px; border: 1px solid var(--line); border-radius: 5px; background: #fff; }
  .panel h2 { margin: 0 0 20px; font: 600 19px 'Manrope', sans-serif; letter-spacing: -.5px; }
  dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; margin: 0; }
  dt { color: var(--muted); font-size: 12px; }
  dd { margin: 5px 0 0; font-size: 14px; }
  .description { color: var(--muted); line-height: 1.7; white-space: pre-wrap; }
  .posting-link { display: inline-block; margin-top: 20px; color: var(--accent-dark); font-size: 13px; font-weight: 700; }
  .status-panel { margin-top: 28px; text-align: center; color: var(--muted); }
  .status-panel button { padding: 10px 14px; border: 1px solid var(--line); border-radius: 3px; background: transparent; cursor: pointer; }
  @media (max-width: 700px) {
    .details-page { width: calc(100% - 36px); padding-top: 30px; }
    .application-heading { align-items: flex-start; flex-wrap: wrap; }
    .heading-actions { flex-wrap: wrap; margin-left: 0; }
    .details-grid, dl { grid-template-columns: 1fr; }
  }
</style>
