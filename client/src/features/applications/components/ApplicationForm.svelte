<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import DateInput from '../../../lib/components/forms/DateInput.svelte';
  import Input from '../../../lib/components/forms/Input.svelte';
  import Select from '../../../lib/components/forms/Select.svelte';
  import Textarea from '../../../lib/components/forms/Textarea.svelte';
  import {
    apiBaseUrl,
    priorityOptions,
    statusOptions,
    toApplicationPayload,
    toFormValues,
    validateApplicationForm,
    workArrangementOptions,
    type Application,
    type ApplicationFormErrors,
    type ApplicationPayload,
    type Resume,
  } from '../applications';

  let {
    id,
    initial = null,
    submitting = false,
    onsubmit,
  }: {
    id: string;
    initial?: Partial<Application> | null;
    submitting?: boolean;
    onsubmit: (payload: ApplicationPayload) => void | Promise<void>;
  } = $props();

  // The form keeps its own copy of the values. Parents remount it (with {#key})
  // to load a different application.
  let values = $state(untrack(() => toFormValues(initial)));
  let hasTriedSubmit = $state(false);
  let resumes = $state<Resume[]>([]);
  let resumesFailed = $state(false);
  let formElement: HTMLFormElement;

  // Show errors only after the first submit, then keep them current as the user types.
  const errors: ApplicationFormErrors = $derived(
    hasTriedSubmit ? validateApplicationForm(values) : {},
  );

  const resumeOptions = $derived([
    { value: '', label: 'No resume selected' },
    ...resumes.map((resume) => ({
      value: resume._id,
      label: `${resume.name} (${resume.version})`,
    })),
  ]);

  onMount(async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/resumes`, { credentials: 'include' });
      if (!response.ok) throw new Error(`Resumes request failed (${response.status})`);
      const result = (await response.json()) as { data: Resume[] };
      resumes = Array.isArray(result.data) ? result.data : [];
    } catch (error) {
      resumesFailed = true;
      console.error('Failed to load resumes:', error);
    }
  });

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    hasTriedSubmit = true;

    if (Object.keys(validateApplicationForm(values)).length) {
      await tick();
      formElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    await onsubmit(toApplicationPayload(values));
  }
</script>

<form {id} class="application-form" bind:this={formElement} onsubmit={handleSubmit} novalidate>
  <fieldset disabled={submitting}>
    <legend>Role</legend>
    <div class="field-grid">
      <Input
        id={`${id}-company`}
        label="Company *"
        bind:value={values.company}
        autocomplete="off"
        required
        error={errors.company}
      />
      <Input
        id={`${id}-job-title`}
        label="Job title *"
        bind:value={values.jobTitle}
        autocomplete="off"
        required
        error={errors.jobTitle}
      />
      <Input
        id={`${id}-location`}
        label="Location"
        bind:value={values.location}
        placeholder="Denver, CO"
      />
      <Select
        id={`${id}-work-arrangement`}
        label="Work arrangement"
        options={workArrangementOptions}
        bind:value={values.workArrangement}
      />
      <div class="span-2">
        <Input
          id={`${id}-posting-url`}
          label="Job posting link"
          type="url"
          bind:value={values.postingUrl}
          autocomplete="url"
          placeholder="https://"
          error={errors.postingUrl}
        />
      </div>
    </div>
  </fieldset>

  <fieldset disabled={submitting}>
    <legend>Progress</legend>
    <div class="field-grid">
      <Select
        id={`${id}-status`}
        label="Status"
        options={statusOptions}
        bind:value={values.status}
      />
      <Select
        id={`${id}-priority`}
        label="Priority"
        options={priorityOptions}
        bind:value={values.priority}
      />
      <DateInput id={`${id}-date-applied`} label="Date applied" bind:value={values.dateApplied} />
      <Select
        id={`${id}-resume`}
        label="Resume version"
        options={resumeOptions}
        bind:value={values.resumeId}
      />
      {#if resumesFailed}
        <p class="hint span-2" role="status">Resumes could not be loaded right now.</p>
      {/if}
      {#if values.status === 'closed'}
        <div class="span-2">
          <Input
            id={`${id}-closed-reason`}
            label="Why was it closed?"
            bind:value={values.closedReason}
            placeholder="Position filled, withdrew, not a fit…"
          />
        </div>
      {/if}
    </div>
  </fieldset>

  <fieldset disabled={submitting}>
    <legend>Next action</legend>
    <div class="field-grid">
      <Input
        id={`${id}-next-action`}
        label="What's next?"
        bind:value={values.nextAction}
        placeholder="Follow up with recruiter"
        error={errors.nextAction}
      />
      <DateInput id={`${id}-next-action-at`} label="Due date" bind:value={values.nextActionAt} />
    </div>
  </fieldset>

  <fieldset disabled={submitting}>
    <legend>Salary</legend>
    <div class="field-grid salary-grid">
      <Input
        id={`${id}-salary-min`}
        label="Minimum"
        bind:value={values.salaryMin}
        placeholder="75000"
        error={errors.salaryMin}
      />
      <Input
        id={`${id}-salary-max`}
        label="Maximum"
        bind:value={values.salaryMax}
        placeholder="90000"
        error={errors.salaryMax}
      />
      <Input id={`${id}-salary-currency`} label="Currency" bind:value={values.salaryCurrency} />
    </div>
  </fieldset>

  <fieldset disabled={submitting}>
    <legend>Notes</legend>
    <div class="field-stack">
      <Input
        id={`${id}-tags`}
        label="Tags (separate with commas)"
        bind:value={values.tags}
        placeholder="JavaScript, Svelte"
        error={errors.tags}
      />
      <Textarea
        id={`${id}-description`}
        label="Description"
        bind:value={values.description}
        maxlength={5000}
        placeholder="Paste the job description or your own notes."
      />
    </div>
  </fieldset>
</form>

<style>
  .application-form {
    display: grid;
    gap: 26px;
  }

  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: 14px;
    padding: 0;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 2px;
    text-transform: uppercase;
  }

  .field-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .salary-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 90px;
  }

  .field-stack {
    display: grid;
    gap: 16px;
  }

  .span-2 {
    grid-column: 1 / -1;
  }

  .hint {
    margin: -6px 0 0;
    color: var(--muted);
    font-size: 12px;
  }

  @media (max-width: 520px) {
    .field-grid,
    .salary-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
