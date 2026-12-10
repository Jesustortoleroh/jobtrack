<script lang="ts">
  import { onMount } from 'svelte';
  import { push, replace } from 'svelte-spa-router';
  import ApplicationCard from '../components/ApplicationCard.svelte';
  import ApplicationForm from '../components/ApplicationForm.svelte';
  import ApplicationFilters from '../components/ApplicationFilters.svelte';
  import ApplicationTable from '../components/ApplicationTable.svelte';
  import {
    defaultFilters,
    filterApplications,
    sortApplications,
    type ApplicationFilters as Filters,
  } from '../applicationFilters';
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import HeaderNav from '../../../lib/components/navigation/HeaderNav.svelte';
  import {
    apiBaseUrl,
    readApiError,
    saveApplication,
    type Application,
    type ApplicationPayload,
    type ApplicationStatus,
  } from '../applications';
  import { toast } from '../../../lib/toast';

  type ViewMode = 'board' | 'list';
  const viewStorageKey = 'jobtrack:applications-view';

  const columns: { status: ApplicationStatus; label: string }[] = [
    { status: 'wishlist', label: 'Wishlist' },
    { status: 'applied', label: 'Applied' },
    { status: 'interviewing', label: 'Interviewing' },
    { status: 'offer', label: 'Offer' },
    { status: 'closed', label: 'Closed' },
  ];

  const apiUrl = `${apiBaseUrl}/applications`;

  let applications = $state<Application[]>([]);
  let isLoading = $state(true);
  let loadError = $state('');
  let isAddDialogOpen = $state(false);
  let isCreating = $state(false);
  let isUpdatingStatus = $state(false);
  let draggedApplicationId = $state<string | null>(null);
  let dragTargetStatus = $state<ApplicationStatus | null>(null);
  // Changing this remounts the form so each new application starts blank.
  let formKey = $state(0);
  // Remember the last view the user picked on this device.
  let view = $state<ViewMode>(readSavedView());
  let filters = $state<Filters>({ ...defaultFilters });

  // What the board and list show after search, filters, and sort are applied.
  const visibleApplications = $derived(
    sortApplications(filterApplications(applications, filters), filters.sort),
  );
  const isFiltering = $derived(
    visibleApplications.length !== applications.length || filters.search.trim() !== '',
  );

  function readSavedView(): ViewMode {
    try {
      return localStorage.getItem(viewStorageKey) === 'list' ? 'list' : 'board';
    } catch {
      return 'board';
    }
  }

  function setView(next: ViewMode) {
    view = next;
    try {
      localStorage.setItem(viewStorageKey, next);
    } catch {
      // Storage can be blocked (private mode); the view still switches for this visit.
    }
  }

  const applicationsByStatus = $derived.by(() => {
    const grouped: Record<ApplicationStatus, Application[]> = {
      wishlist: [],
      applied: [],
      interviewing: [],
      offer: [],
      closed: [],
    };

    for (const application of visibleApplications) {
      grouped[application.status]?.push(application);
    }

    return grouped;
  });

  $effect(() => {
    document.title = `Applications (${applications.length}) — JobTrack`;
  });

  function navigate(path: string) {
    void push(path);
  }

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
      console.error('Failed to load applications:', error);
    } finally {
      isLoading = false;
    }
  }

  function openAddDialog() {
    formKey += 1;
    isAddDialogOpen = true;
  }

  function clearAddQuery() {
    const [, query = ''] = window.location.hash.split('?');
    if (new URLSearchParams(query).get('add') === 'true') {
      void replace('/applications');
    }
  }

  async function createApplication(payload: ApplicationPayload) {
    isCreating = true;

    try {
      await saveApplication(payload);
      clearAddQuery();
      isAddDialogOpen = false;
      toast.success('Application added.');
      await loadApplications();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'We could not add this application. Please try again.',
      );
      console.error('Failed to create application:', error);
    } finally {
      isCreating = false;
    }
  }

  function handleDragStart(event: DragEvent, applicationId: string) {
    if (isUpdatingStatus) {
      event.preventDefault();
      return;
    }

    draggedApplicationId = applicationId;
    dragTargetStatus = null;
    event.dataTransfer?.setData('text/plain', applicationId);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  function handleDragOver(event: DragEvent, status: ApplicationStatus) {
    if (!draggedApplicationId || isUpdatingStatus) return;

    event.preventDefault();
    dragTargetStatus = status;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  function handleDragEnd() {
    draggedApplicationId = null;
    dragTargetStatus = null;
  }

  async function handleDrop(event: DragEvent, status: ApplicationStatus) {
    event.preventDefault();
    const applicationId = draggedApplicationId;
    handleDragEnd();

    if (!applicationId || isUpdatingStatus) return;

    const application = applications.find((item) => item._id === applicationId);
    if (!application || application.status === status) return;

    const previousStatus = application.status;
    isUpdatingStatus = true;
    applications = applications.map((item) =>
      item._id === applicationId ? { ...item, status } : item,
    );

    try {
      const response = await fetch(
        `${apiUrl}/${encodeURIComponent(applicationId)}/status`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      );

      if (!response.ok) {
        throw new Error(
          await readApiError(response, 'We could not update the application status.'),
        );
      }

      const targetColumn = columns.find((column) => column.status === status);
      toast.success(`Application moved to ${targetColumn?.label ?? status}.`);
    } catch (error) {
      applications = applications.map((item) =>
        item._id === applicationId ? { ...item, status: previousStatus } : item,
      );
      toast.error(
        error instanceof Error
          ? error.message
          : 'We could not update the application status. Please try again.',
      );
      console.error('Failed to update application status:', error);
    } finally {
      isUpdatingStatus = false;
    }
  }

  onMount(() => {
    void loadApplications();

    const [, query = ''] = window.location.hash.split('?');
    if (new URLSearchParams(query).get('add') === 'true') {
      openAddDialog();
    }
  });
</script>

<svelte:head>
  <meta name="description" content="Track every job application on your JobTrack board." />
</svelte:head>

<HeaderNav onNavigate={navigate} />

<main class="applications-page">
  <div class="page-heading">
    <div>
      <p class="eyebrow"><span></span> Your search</p>
      <h1>Applications</h1>
      <p class="lede">Keep every opportunity moving forward.</p>
    </div>
    <div class="heading-actions">
      <div class="view-toggle" role="group" aria-label="View applications as">
        <button type="button" aria-pressed={view === 'board'} onclick={() => setView('board')}>
          Board
        </button>
        <button type="button" aria-pressed={view === 'list'} onclick={() => setView('list')}>
          List
        </button>
      </div>
      <button class="add-button" type="button" onclick={openAddDialog}>
        + Add Application
      </button>
    </div>
  </div>

  {#if isLoading}
    <div class="board-message" role="status">Loading your applications…</div>
  {:else if loadError}
    <div class="board-message error-message" role="alert">
      <p>{loadError}</p>
      <button type="button" onclick={() => void loadApplications()}>Try again</button>
    </div>
  {:else}
    {#if applications.length}
      <ApplicationFilters
        bind:filters
        {applications}
        shownCount={visibleApplications.length}
      />
    {/if}

    {#if view === 'list'}
      {#if visibleApplications.length}
        <ApplicationTable
          applications={visibleApplications}
          onopen={(applicationId) => navigate(`/applications/${applicationId}`)}
        />
      {:else if applications.length}
        <div class="board-message">
          <p>No applications match your search and filters.</p>
          <button type="button" onclick={() => (filters = { ...defaultFilters, sort: filters.sort })}>
            Clear search and filters
          </button>
        </div>
      {:else}
        <div class="board-message">
          <p>No applications yet.</p>
          <button type="button" onclick={openAddDialog}>Add your first application</button>
        </div>
      {/if}
    {:else}
      <div class="board-scroll" aria-label="Application board">
        <div class="board-columns">
          {#each columns as column (column.status)}
            {@const columnApplications = applicationsByStatus[column.status]}
            <section
              class="board-column"
              class:drop-target={dragTargetStatus === column.status}
              aria-labelledby={`column-${column.status}`}
              ondragover={(event) => handleDragOver(event, column.status)}
              ondrop={(event) => void handleDrop(event, column.status)}
            >
              <header class="column-heading">
                <h2 id={`column-${column.status}`}>{column.label}</h2>
                <span class="count-badge">{columnApplications.length}</span>
              </header>

              <div class="column-cards">
                {#if columnApplications.length}
                  {#each columnApplications as application (application._id)}
                    <a
                      class="card-link"
                      class:dragging={draggedApplicationId === application._id}
                      href={`#/applications/${application._id}`}
                      aria-label={`${application.company}, ${application.jobTitle}: view details or drag to change status`}
                      draggable={!isUpdatingStatus}
                      ondragstart={(event) => handleDragStart(event, application._id)}
                      ondragend={handleDragEnd}
                    >
                      <ApplicationCard {application} />
                    </a>
                  {/each}
                {:else}
                  <p class="empty-column">{isFiltering ? 'No matches' : 'No applications yet'}</p>
                {/if}
              </div>
            </section>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</main>

<Dialog
  id="add-application"
  title="Add application"
  description="Only company and job title are required. You can fill in the rest later."
  bind:open={isAddDialogOpen}
  onclose={clearAddQuery}
  closeOnBackdrop={!isCreating}
  closeOnEscape={!isCreating}
>
  {#key formKey}
    <ApplicationForm id="add-application-form" submitting={isCreating} onsubmit={createApplication} />
  {/key}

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
        form="add-application-form"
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

  .heading-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .view-toggle {
    display: inline-flex;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: #fff;
  }

  .view-toggle button {
    min-height: 36px;
    padding: 0 14px;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: var(--muted);
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .view-toggle button:hover {
    color: var(--ink);
  }

  .view-toggle button[aria-pressed='true'] {
    background: var(--ink);
    color: #fff;
  }

  .view-toggle button:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 1px;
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
    border-radius: 6px;
    transition: background-color 0.18s ease, box-shadow 0.18s ease;
  }

  .board-column.drop-target {
    background: #ffffff80;
    box-shadow: inset 0 0 0 2px var(--accent);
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

  .card-link {
    display: block;
    border-radius: 5px;
    color: inherit;
    text-decoration: none;
    cursor: grab;
  }

  .card-link:active {
    cursor: grabbing;
  }

  .card-link.dragging {
    opacity: 0.45;
  }

  .card-link:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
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

  .board-message p {
    margin: 0 0 14px;
  }

  .board-message button {
    padding: 10px 14px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    cursor: pointer;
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

    .heading-actions {
      width: 100%;
      justify-content: space-between;
    }

    /* Stack the status columns top to bottom so every column fits the screen. */
    .board-scroll {
      overflow-x: visible;
      padding: 12px;
    }

    .board-columns {
      flex-direction: column;
      gap: 18px;
      width: 100%;
    }

    .board-column {
      width: 100%;
      min-height: 0;
      flex: 0 0 auto;
    }

    .column-heading {
      min-height: 32px;
      margin-bottom: 8px;
    }

    .column-cards {
      min-height: 0;
    }

    .empty-column {
      min-height: 0;
      padding: 12px;
    }
  }
</style>
