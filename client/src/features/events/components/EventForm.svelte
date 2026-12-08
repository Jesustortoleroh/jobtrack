<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Input from '../../../lib/components/forms/Input.svelte';
  import Select from '../../../lib/components/forms/Select.svelte';
  import Textarea from '../../../lib/components/forms/Textarea.svelte';
  import type { Application } from '../../applications/applications';
  import {
    type EventPayload,
    type EventSubmission,
    type EventType,
    type JobEvent,
  } from '../events';

  type EventFormValues = {
    applicationId: string;
    type: EventType;
    title: string;
    startsAt: string;
    endsAt: string;
    location: string;
    meetingUrl: string;
    participants: string;
    notes: string;
    outcome: string;
  };

  type EventFormErrors = Partial<Record<keyof EventFormValues, string>>;

  let {
    id,
    initial = null,
    applicationId = '',
    applicationLabel = '',
    applications,
    lockApplication = false,
    submitting = false,
    onsubmit,
  }: {
    id: string;
    initial?: JobEvent | null;
    applicationId?: string;
    applicationLabel?: string;
    applications?: Application[];
    lockApplication?: boolean;
    submitting?: boolean;
    onsubmit: (submission: EventSubmission) => void | Promise<void>;
  } = $props();

  const typeOptions: { value: EventType; label: string }[] = [
    { value: 'phone_screen', label: 'Phone screen' },
    { value: 'interview', label: 'Interview' },
    { value: 'assessment', label: 'Assessment' },
    { value: 'follow_up', label: 'Follow-up' },
    { value: 'other', label: 'Other' },
  ];

  function toDateTimeInput(value?: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  }

  function toFormValues(event?: JobEvent | null, fixedApplicationId = ''): EventFormValues {
    return {
      applicationId: event?.applicationId ?? fixedApplicationId,
      type: event?.type ?? 'interview',
      title: event?.title ?? '',
      startsAt: toDateTimeInput(event?.startsAt),
      endsAt: toDateTimeInput(event?.endsAt),
      location: event?.location ?? '',
      meetingUrl: event?.meetingUrl ?? '',
      participants: event?.participants?.join(', ') ?? '',
      notes: event?.notes ?? '',
      outcome: event?.outcome ?? '',
    };
  }

  let values = $state(untrack(() => toFormValues(initial, applicationId)));
  let hasTriedSubmit = $state(false);
  let formElement: HTMLFormElement;

  function validate(): EventFormErrors {
    const errors: EventFormErrors = {};
    if (!values.applicationId) errors.applicationId = 'Choose an application.';
    if (!values.title.trim()) errors.title = 'Enter an event title.';
    else if (values.title.trim().length > 150) errors.title = 'Use 150 characters or fewer.';

    const startsAt = values.startsAt ? new Date(values.startsAt) : null;
    if (!startsAt || Number.isNaN(startsAt.getTime())) {
      errors.startsAt = 'Choose a valid start date and time.';
    }

    const endsAt = values.endsAt ? new Date(values.endsAt) : null;
    if (values.endsAt && (!endsAt || Number.isNaN(endsAt.getTime()))) {
      errors.endsAt = 'Choose a valid end date and time.';
    } else if (startsAt && endsAt && endsAt < startsAt) {
      errors.endsAt = 'End time must be after the start time.';
    }

    if (values.location.trim().length > 200) {
      errors.location = 'Use 200 characters or fewer.';
    }
    if (values.meetingUrl.trim()) {
      if (values.meetingUrl.trim().length > 500) {
        errors.meetingUrl = 'Use 500 characters or fewer.';
      }
      try {
        const url = new URL(values.meetingUrl.trim());
        if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error();
      } catch {
        errors.meetingUrl = 'Enter a full link starting with http:// or https://.';
      }
    }
    if (values.notes.length > 5000) errors.notes = 'Use 5000 characters or fewer.';
    if (values.outcome.trim().length > 500) errors.outcome = 'Use 500 characters or fewer.';

    return errors;
  }

  const errors = $derived(hasTriedSubmit ? validate() : {});
  const applicationOptions = $derived(
    (applications ?? []).map((application) => ({
      value: application._id,
      label: `${application.company} — ${application.jobTitle}`,
    })),
  );
  const selectedApplicationLabel = $derived.by(() => {
    if (applicationLabel) return applicationLabel;
    const application = applications?.find((item) => item._id === values.applicationId);
    return application ? `${application.company} — ${application.jobTitle}` : 'Selected application';
  });

  function toPayload(): EventPayload {
    const timestamp = (value: string) => (value ? new Date(value).toISOString() : null);
    const optionalText = (value: string) => value.trim() || null;

    return {
      type: values.type,
      title: values.title.trim(),
      startsAt: timestamp(values.startsAt) ?? '',
      endsAt: timestamp(values.endsAt),
      location: optionalText(values.location),
      meetingUrl: optionalText(values.meetingUrl),
      participants: values.participants
        .split(/[,\n]/)
        .map((participant) => participant.trim())
        .filter(Boolean),
      notes: optionalText(values.notes),
      outcome: optionalText(values.outcome),
    };
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    hasTriedSubmit = true;
    const validationErrors = validate();
    if (Object.keys(validationErrors).length) {
      await tick();
      formElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    await onsubmit({ applicationId: values.applicationId, payload: toPayload() });
  }
</script>

<form {id} class="event-form" bind:this={formElement} onsubmit={handleSubmit} novalidate>
  <fieldset disabled={submitting}>
    {#if applications}
      <div class="field-stack">
        <Select
          id={`${id}-application`}
          label="Application *"
          options={applicationOptions}
          bind:value={values.applicationId}
          placeholder="Choose an application"
          required
          disabled={lockApplication}
          error={errors.applicationId}
        />
      </div>
    {:else if applicationLabel || applicationId}
      <p class="application-context">
        Application: <strong>{selectedApplicationLabel}</strong>
      </p>
    {/if}

    <div class="field-grid">
      <Select
        id={`${id}-type`}
        label="Event type *"
        options={typeOptions}
        bind:value={values.type}
      />
      <Input
        id={`${id}-title`}
        label="Title *"
        bind:value={values.title}
        placeholder="First-round interview"
        required
        error={errors.title}
      />
      <label class="date-field" for={`${id}-starts-at`}>
        <span>Starts *</span>
        <input
          id={`${id}-starts-at`}
          type="datetime-local"
          bind:value={values.startsAt}
          required
          aria-invalid={errors.startsAt ? 'true' : undefined}
          aria-describedby={errors.startsAt ? `${id}-starts-at-error` : undefined}
        />
        {#if errors.startsAt}
          <span class="validation-message" id={`${id}-starts-at-error`} role="alert">
            {errors.startsAt}
          </span>
        {/if}
      </label>
      <label class="date-field" for={`${id}-ends-at`}>
        <span>Ends</span>
        <input
          id={`${id}-ends-at`}
          type="datetime-local"
          bind:value={values.endsAt}
          aria-invalid={errors.endsAt ? 'true' : undefined}
          aria-describedby={errors.endsAt ? `${id}-ends-at-error` : undefined}
        />
        {#if errors.endsAt}
          <span class="validation-message" id={`${id}-ends-at-error`} role="alert">
            {errors.endsAt}
          </span>
        {/if}
      </label>
      <Input
        id={`${id}-location`}
        label="Location"
        bind:value={values.location}
        placeholder="Office or video call"
        error={errors.location}
      />
      <Input
        id={`${id}-meeting-url`}
        label="Meeting link"
        type="url"
        bind:value={values.meetingUrl}
        placeholder="https://"
        error={errors.meetingUrl}
      />
      <Input
        id={`${id}-participants`}
        label="Participants"
        bind:value={values.participants}
        placeholder="Separate names with commas"
      />
      <Input
        id={`${id}-outcome`}
        label="Outcome"
        bind:value={values.outcome}
        placeholder="Optional result or follow-up"
        error={errors.outcome}
      />
    </div>
    <div class="field-stack notes-field">
      <Textarea
        id={`${id}-notes`}
        label="Notes"
        bind:value={values.notes}
        maxlength={5000}
        placeholder="Topics, preparation, or other details."
        error={errors.notes}
      />
    </div>
  </fieldset>
</form>

<style>
  .event-form {
    display: grid;
    gap: 20px;
  }

  fieldset {
    display: grid;
    gap: 20px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .field-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .field-stack {
    display: grid;
    gap: 16px;
  }

  .date-field {
    display: grid;
    gap: 9px;
  }

  .date-field > span:first-child,
  .application-context {
    color: var(--ink);
    font-size: 12px;
    font-weight: 700;
  }

  .date-field input {
    width: 100%;
    min-height: 50px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
  }

  .date-field input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px #e9674520;
    outline: none;
  }

  .date-field input[aria-invalid='true'] {
    border-color: var(--accent);
  }

  .validation-message {
    color: #8c321e;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
  }

  .application-context {
    margin: 0;
    color: var(--muted);
    font-weight: 400;
  }

  .application-context strong {
    color: var(--ink);
  }

  .notes-field {
    margin-top: 0;
  }

  @media (max-width: 520px) {
    .field-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
