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
    deleteApplication,
    priorityOptions,
    saveApplication,
    statusOptions,
    workArrangementOptions,
    type Application as ApplicationRecord,
    type ApplicationPayload,
  } from '../applications';
  import { toast } from '../../../lib/toast';
  import { resumeFileUrl } from '../../resumes/resumes';

  type LinkedResume = {
    _id: string;
    name: string;
    version: string;
    fileUrl?: string | null;
    fileName?: string | null;
  };
  type Application = ApplicationRecord & {
    resume?: LinkedResume | null;
    related?: { contacts?: Contact[] };
  };

  let { params = {} }: { params?: Record<string, string> } = $props();
  let application = $state<Application | null>(null);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let isNotFound = $state(false);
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
  let isDeleteDialogOpen = $state(false);
  let isDeleting = $state(false);

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

  // Flags a next action that is due today or already past due.
  const nextActionState = $derived.by(() => {
    const due = dateOnly(application?.nextActionAt);
    if (!due) return null;
    const today = new Date().toISOString().slice(0, 10);
    if (due < today) return { label: 'Overdue', tone: 'overdue' };
    if (due === today) return { label: 'Due today', tone: 'today' };
    return null;
  });

  async function loadApplication(id: string) {
    loadedId = id;
    contactsRequestId += 1;
    isLoading = true;
    hasLoadError = false;
    isNotFound = false;
    application = null;
    allContacts = [];
    associatedContacts = [];
    isLoadingContacts = false;
    contactsLoadError = '';

    try {
      const response = await fetch(`${baseUrl()}/applications/${encodeURIComponent(id)}`, {
        credentials: 'include',
      });
      if (response.status === 404) {
        if (loadedId === id) isNotFound = true;
        return;
      }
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
      if (application.resume?._id !== (saved.resumeId ?? undefined)) {
        await refreshResume(application._id);
      }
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

  /** The update response has no resume details, so fetch them again when the resume changes. */
  async function refreshResume(id: string) {
    try {
      const response = await fetch(`${baseUrl()}/applications/${encodeURIComponent(id)}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error(`Application request failed (${response.status})`);
      const result = (await response.json()) as { data: Application };
      if (application?._id === id) application = { ...application, resume: result.data.resume ?? null };
    } catch (error) {
      console.error('Failed to refresh the linked resume:', error);
    }
  }

  async function confirmDelete() {
    if (!application) return;
    isDeleting = true;

    try {
      await deleteApplication(application._id);
      isDeleteDialogOpen = false;
      toast.success(`${application.company} — ${application.jobTitle} was deleted.`);
      navigate('/applications');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'We could not delete this application. Please try again.',
      );
      console.error('Failed to delete application:', error);
    } finally {
      isDeleting = false;
    }
  }

  function navigate(path: string) {
    void push(path);
  }

  function labelFor(options: { value: string; label: string }[], value?: string | null) {
    return options.find((option) => option.value === value)?.label ?? null;
  }

  function dateOnly(value?: string | null) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }

  /** Dates are saved at noon UTC, so format them in UTC to show the same day everywhere. */
  function formatDate(value?: string | null) {
    if (!value) return 'Not set';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Not set'
      : new Intl.DateTimeFormat(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(date);
  }

  function formatSalary(app: Application) {
    const { salaryMin: min, salaryMax: max } = app;
    if (min == null && max == null) return 'Not set';
    const currency = app.salaryCurrency || 'USD';
    let format: (value: number) => string;
    try {
      const formatter = new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      });
      format = (value) => formatter.format(value);
    } catch {
      // An unknown currency code throws, so fall back to plain numbers.
      format = (value) => `${value.toLocaleString()} ${currency}`;
    }
    if (min != null && max != null) return min === max ? format(min) : `${format(min)} – ${format(max)}`;
    return min != null ? `From ${format(min)}` : `Up to ${format(max as number)}`;
  }

  /** Only allow http(s) links so a saved value can't run script when clicked. */
  function safeLink(value?: string | null) {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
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
  {:else if isNotFound}
    <section class="status-panel" role="alert">
      <p><strong>Application not found</strong></p>
      <p>It may have been deleted, or the link may be wrong.</p>
      <button type="button" onclick={() => navigate('/applications')}>Back to applications</button>
    </section>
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
        <button class="secondary-button" type="button" onclick={openEditDialog}>Edit</button>
        <button class="delete-button" type="button" onclick={() => (isDeleteDialogOpen = true)}>
          Delete
        </button>
      </div>
    </section>

    <section class="status-strip" aria-label="Application status">
      <div>
        <span class="strip-label">Status</span>
        <span class={`badge status-${application.status ?? 'wishlist'}`}>
          {labelFor(statusOptions, application.status) ?? 'Wishlist'}
        </span>
      </div>
      <div>
        <span class="strip-label">Priority</span>
        <span class={`badge priority-${application.priority ?? 'medium'}`}>
          {labelFor(priorityOptions, application.priority) ?? 'Medium'}
        </span>
      </div>
      <div>
        <span class="strip-label">Next action</span>
        {#if application.nextAction}
          <span>
            <strong>{application.nextAction}</strong>
            {#if application.nextActionAt}
              <span class="muted"> · by {formatDate(application.nextActionAt)}</span>
            {/if}
            {#if nextActionState}
              <span class={`badge due-badge due-${nextActionState.tone}`}>{nextActionState.label}</span>
            {/if}
          </span>
        {:else}
          <span class="muted">None set. Use Edit to add one.</span>
        {/if}
      </div>
    </section>

    {#if application.status === 'closed' && application.closedReason}
      <p class="closed-note"><strong>Closed:</strong> {application.closedReason}</p>
    {/if}

    <div class="details-grid">
      <section class="panel">
        <h2>Job information</h2>
        <dl>
          <div><dt>Location</dt><dd>{application.location || 'Not set'}</dd></div>
          <div>
            <dt>Work arrangement</dt>
            <dd>{labelFor(workArrangementOptions, application.workArrangement ?? '') ?? 'Not set'}</dd>
          </div>
          <div><dt>Salary</dt><dd>{formatSalary(application)}</dd></div>
          <div><dt>Date applied</dt><dd>{formatDate(application.dateApplied)}</dd></div>
          <div><dt>Added</dt><dd>{formatDate(application.createdAt)}</dd></div>
        </dl>
        {#if safeLink(application.postingUrl)}
          <a class="posting-link" href={safeLink(application.postingUrl)} target="_blank" rel="noreferrer">
            View job posting<span class="visually-hidden"> (opens in a new tab)</span> ↗
          </a>
        {/if}
      </section>

      <section class="panel">
        <h2>Description</h2>
        <p class="description">{application.description || 'No description added.'}</p>
      </section>

      <section class="panel">
        <h2>Resume</h2>
        {#if application.resume}
          <p class="resume-name">{application.resume.name}</p>
          <p class="muted">Version {application.resume.version}</p>
          {#if application.resume.fileName}
            <a class="posting-link" href={resumeFileUrl(application.resume._id)} target="_blank" rel="noreferrer">
              Open resume<span class="visually-hidden"> (opens in a new tab)</span> ↗
            </a>
          {:else if safeLink(application.resume.fileUrl)}
            <a class="posting-link" href={safeLink(application.resume.fileUrl)} target="_blank" rel="noreferrer">
              Open resume<span class="visually-hidden"> (opens in a new tab)</span> ↗
            </a>
          {/if}
        {:else}
          <p class="muted">No resume linked. Choose one with Edit.</p>
        {/if}
      </section>

      <section class="panel">
        <h2>Tags</h2>
        {#if application.tags?.length}
          <ul class="tag-list">
            {#each application.tags as tag (tag)}
              <li>{tag}</li>
            {/each}
          </ul>
        {:else}
          <p class="muted">No tags. Add some with Edit.</p>
        {/if}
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

<Dialog
  id="delete-application"
  title="Delete this application?"
  description={application ? `${application.company} — ${application.jobTitle}` : undefined}
  bind:open={isDeleteDialogOpen}
  closeOnBackdrop={!isDeleting}
  closeOnEscape={!isDeleting}
>
  <p class="delete-copy">
    This permanently deletes the application along with its interviews and notes. This can't be
    undone.
  </p>
  <p class="delete-copy muted">Your contacts and resumes are kept.</p>

  {#snippet footer()}
    <div class="dialog-actions">
      <button
        class="secondary-button"
        type="button"
        onclick={() => (isDeleteDialogOpen = false)}
        disabled={isDeleting}
      >
        Cancel
      </button>
      <button class="danger-button" type="button" onclick={confirmDelete} disabled={isDeleting}>
        {isDeleting ? 'Deleting…' : 'Delete application'}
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
  .delete-button, .danger-button { min-height: 40px; padding: 0 16px; border-radius: 3px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .delete-button { border: 1px solid #bf4c34; background: transparent; color: #a73a24; }
  .delete-button:hover { background: #a73a24; color: #fff; }
  .danger-button { border: 0; background: #a73a24; color: #fff; }
  .danger-button:hover:not(:disabled) { background: #8a2f1d; }
  .secondary-button:disabled, .primary-button:disabled, .danger-button:disabled { cursor: wait; opacity: .6; }
  .delete-copy { margin: 0 0 10px; font-size: 14px; line-height: 1.6; }
  .status-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 36px; margin-bottom: 16px; padding: 16px 20px; border: 1px solid var(--line); border-radius: 5px; background: #fff; }
  .status-strip > div { display: flex; align-items: center; gap: 10px; font-size: 14px; }
  .strip-label { color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 700; }
  .status-wishlist { background: #eceae3; color: #4a4c45; }
  .status-applied { background: #e3ecf7; color: #1f4f86; }
  .status-interviewing { background: #fbeedc; color: #7a4a0c; }
  .status-offer { background: #e1f1e4; color: #1e6331; }
  .status-closed { background: #ececec; color: #555; }
  .priority-low { background: #eef0ea; color: #4d5346; }
  .priority-medium { background: #f6efdf; color: #6c5413; }
  .priority-high { background: #f9e2da; color: #8c321e; }
  .due-badge { margin-left: 8px; }
  .due-overdue { background: #f9e2da; color: #8c321e; }
  .due-today { background: #fbeedc; color: #7a4a0c; }
  .closed-note { margin: 0 0 16px; padding: 12px 16px; border-left: 3px solid #999; background: #f3f3f1; font-size: 14px; }
  .muted { margin: 0; color: var(--muted); font-size: 14px; }
  .resume-name { margin: 0 0 4px; font-weight: 700; }
  .tag-list { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .tag-list li { padding: 5px 10px; border: 1px solid var(--line); border-radius: 20px; background: #f8f7f1; font-size: 12px; font-weight: 600; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .details-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .panel, .status-panel { padding: 24px; border: 1px solid var(--line); border-radius: 5px; background: #fff; }
  .panel h2 { margin: 0 0 20px; font: 600 19px 'Manrope', sans-serif; letter-spacing: -.5px; }
  dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; margin: 0; }
  dt { color: var(--muted); font-size: 12px; }
  dd { margin: 5px 0 0; font-size: 14px; }
  .description { color: var(--muted); line-height: 1.7; white-space: pre-wrap; }
  .posting-link { display: inline-block; margin-top: 20px; color: var(--accent-dark); font-size: 13px; font-weight: 700; }
  .status-panel { margin-top: 28px; text-align: center; color: var(--muted); }
  .status-panel p { margin: 0 0 12px; }
  .status-panel button { padding: 10px 14px; border: 1px solid var(--line); border-radius: 3px; background: transparent; cursor: pointer; }
  @media (max-width: 700px) {
    .details-page { width: calc(100% - 36px); padding-top: 30px; }
    .application-heading { align-items: flex-start; flex-wrap: wrap; }
    .heading-actions { flex-wrap: wrap; margin-left: 0; }
    .details-grid, dl { grid-template-columns: 1fr; }
  }
</style>
