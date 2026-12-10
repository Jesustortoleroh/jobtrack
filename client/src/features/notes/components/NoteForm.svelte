<script lang="ts">
  import { untrack } from 'svelte';
  import Select from '../../../lib/components/forms/Select.svelte';
  import Textarea from '../../../lib/components/forms/Textarea.svelte';
  import {
    createNote,
    updateNote,
    type Note,
    type NotePayload,
    type NoteType,
  } from '../notes';

  let {
    id,
    note = null,
    applicationId,
    contactId,
    isSaving = $bindable(false),
    onsaved,
  }: {
    id: string;
    note?: Note | null;
    applicationId?: string;
    contactId?: string;
    isSaving?: boolean;
    onsaved?: (note: Note) => void;
  } = $props();

  let body = $state(untrack(() => note?.body ?? ''));
  let noteType = $state<NoteType>(untrack(() => note?.noteType ?? 'general'));
  let bodyError = $state('');
  let formError = $state('');
  const isEditing = $derived(Boolean(note));

  const noteTypeOptions: { value: NoteType; label: string }[] = [
    { value: 'general', label: 'General' },
    { value: 'contact', label: 'Contact' },
    { value: 'status_change', label: 'Status change' },
  ];

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    bodyError = '';
    formError = '';

    const trimmedBody = body.trim();
    if (!trimmedBody) {
      bodyError = 'Enter a note.';
      return;
    }

    isSaving = true;
    try {
      const payload: NotePayload = {
        body: trimmedBody,
        noteType,
        ...(contactId ? { contactId } : {}),
      };
      let saved: Note;
      if (note) {
        saved = await updateNote(note._id, payload);
      } else if (applicationId) {
        saved = await createNote({ ...payload, applicationId });
      } else {
        formError = contactId
          ? 'Notes must be created from an application. A contact can be linked to the note.'
          : 'An application is required to create a note.';
        return;
      }
      onsaved?.(saved);
    } catch (error) {
      formError = error instanceof Error ? error.message : 'We could not save this note.';
      console.error('Failed to save note:', error);
    } finally {
      isSaving = false;
    }
  }
</script>

<form {id} class="note-form" aria-label={isEditing ? 'Edit note' : 'Add note'} onsubmit={handleSubmit} novalidate>
  <fieldset disabled={isSaving}>
    <Select
      id={`${id}-type`}
      label="Note type"
      options={noteTypeOptions}
      bind:value={noteType}
    />
    <Textarea
      id={`${id}-body`}
      label="Note"
      bind:value={body}
      placeholder="Write down a detail worth remembering…"
      required
      maxlength={5000}
      error={bodyError}
    />
  </fieldset>
  {#if formError}
    <p class="form-error" role="alert">{formError}</p>
  {/if}
</form>

<style>
  .note-form,
  fieldset {
    display: grid;
    gap: 18px;
  }

  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .form-error {
    margin: 0;
    color: #8c321e;
    font-size: 12px;
    line-height: 1.5;
  }
</style>
