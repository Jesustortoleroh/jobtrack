<script lang="ts">
  import { onMount } from 'svelte';
  import {
    activeFilterCount,
    appliedWithinOptions,
    defaultFilters,
    locationOptions,
    noResumeValue,
    sortOptions,
    type ApplicationFilters,
  } from '../applicationFilters';
  import {
    apiBaseUrl,
    statusOptions,
    workArrangementOptions,
    type Application,
    type Resume,
  } from '../applications';

  let {
    filters = $bindable(),
    applications,
    shownCount,
  }: {
    filters: ApplicationFilters;
    applications: Application[];
    shownCount: number;
  } = $props();

  let resumes = $state<Resume[]>([]);
  let showFilters = $state(activeFilterCount(filters) > 0);

  const filterCount = $derived(activeFilterCount(filters));
  const isFiltering = $derived(filterCount > 0 || filters.search.trim() !== '');
  const locations = $derived(locationOptions(applications));

  onMount(async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/resumes`, { credentials: 'include' });
      if (!response.ok) throw new Error(`Resumes request failed (${response.status})`);
      const result = (await response.json()) as { data: Resume[] };
      resumes = Array.isArray(result.data) ? result.data : [];
    } catch (error) {
      // The resume filter still offers "No resume"; the rest of the page works.
      console.error('Failed to load resumes for filters:', error);
    }
  });

  /** Clears the search and every filter, but keeps the chosen sort. */
  function clearFilters() {
    filters = { ...defaultFilters, sort: filters.sort };
  }
</script>

<section class="filters" aria-label="Search, filter, and sort applications">
  <div class="toolbar">
    <label class="search">
      <span class="visually-hidden">Search applications</span>
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5" /><path d="m13 13 4 4" /></svg>
      <input
        type="search"
        placeholder="Search by company or job title"
        autocomplete="off"
        bind:value={filters.search}
      />
    </label>

    <button
      class="filters-button"
      class:active={filterCount > 0}
      type="button"
      aria-expanded={showFilters}
      aria-controls="application-filter-panel"
      onclick={() => (showFilters = !showFilters)}
    >
      Filters{filterCount ? ` (${filterCount})` : ''}
    </button>

    <label class="sort">
      <span>Sort</span>
      <select bind:value={filters.sort}>
        {#each sortOptions as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    </label>
  </div>

  {#if showFilters}
    <div class="panel" id="application-filter-panel">
      <label>
        <span>Status</span>
        <select bind:value={filters.status}>
          <option value="">All statuses</option>
          {#each statusOptions as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </label>

      <label>
        <span>Location</span>
        <select bind:value={filters.location}>
          <option value="">All locations</option>
          {#each locations as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </label>

      <label>
        <span>Work arrangement</span>
        <select bind:value={filters.workArrangement}>
          <option value="">Any</option>
          {#each workArrangementOptions.filter((option) => option.value) as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </label>

      <label>
        <span>Resume</span>
        <select bind:value={filters.resumeId}>
          <option value="">Any resume</option>
          <option value={noResumeValue}>No resume</option>
          {#each resumes as resume (resume._id)}
            <option value={resume._id}>{resume.name} ({resume.version})</option>
          {/each}
        </select>
      </label>

      <label>
        <span>Date applied</span>
        <select bind:value={filters.appliedWithin}>
          {#each appliedWithinOptions as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </label>
    </div>
  {/if}

  {#if isFiltering}
    <div class="summary">
      <p role="status">
        Showing {shownCount} of {applications.length}
        {applications.length === 1 ? 'application' : 'applications'}
      </p>
      <button class="clear-button" type="button" onclick={clearFilters}>
        Clear search and filters
      </button>
    </div>
  {/if}
</section>

<style>
  .filters {
    display: grid;
    gap: 12px;
    margin-bottom: 18px;
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .search {
    position: relative;
    flex: 1 1 220px;
  }

  .search svg {
    position: absolute;
    top: 50%;
    left: 12px;
    width: 16px;
    transform: translateY(-50%);
    fill: none;
    stroke: var(--muted);
    stroke-linecap: round;
    stroke-width: 1.7;
    pointer-events: none;
  }

  input,
  select {
    min-height: 40px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
  }

  input {
    width: 100%;
    padding: 0 12px 0 36px;
  }

  select {
    padding: 0 10px;
    cursor: pointer;
  }

  input:focus-visible,
  select:focus-visible,
  button:focus-visible {
    outline: 3px solid #e9674540;
    outline-offset: 1px;
    border-color: var(--accent);
  }

  .filters-button {
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .filters-button:hover,
  .filters-button[aria-expanded='true'] {
    border-color: var(--ink);
  }

  .filters-button.active {
    border-color: var(--accent);
    color: var(--accent-dark);
  }

  .sort {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
    font-size: 12px;
    font-weight: 700;
  }

  .panel {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 12px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: #fff;
  }

  .panel label {
    display: grid;
    gap: 6px;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .panel select {
    width: 100%;
    text-transform: none;
    letter-spacing: normal;
    font-weight: 400;
  }

  .summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    color: var(--muted);
    font-size: 13px;
  }

  .summary p {
    margin: 0;
  }

  .clear-button {
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent-dark);
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .clear-button:hover {
    text-decoration: underline;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  @media (max-width: 900px) {
    .panel {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 520px) {
    .panel {
      grid-template-columns: 1fr;
    }

    .sort {
      flex: 1 1 100%;
    }

    .sort select {
      flex: 1;
    }
  }
</style>
