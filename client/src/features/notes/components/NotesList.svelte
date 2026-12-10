<script lang="ts">
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import { toast } from '../../../lib/toast';
  import NoteForm from './NoteForm.svelte';
  import {
    deleteNote,
    fetchNotes,
    type Note,
    type NoteType,
  } from '../notes';

  let { applicationId }: { applicationId: string } = $props();

  let notes = $state<Note[]>([]);
  let isLoading = $state(true);
  let loadError = $state('');
  let reloadKey = $state(0);
  let isNoteDialogOpen = $state(false);
  let isSavingNote = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isDeletingNote = $state(false);
  let selectedNote = $state<Note | null>(null);
  let noteToDelete = $state<Note | null>(null);
  let formKey = $state(0);
  let requestId = 0;

  const noteTypeLabels: Record<NoteType, string> = {
    general: 'General',
    contact: 'Contact',
    status_change: 'Status change',
  };

  function sortNotes(items: Note[]) {
    return [...items].sort(
      (first, second) =>
        new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
    );
  }

  async function loadNotes(id: string) {
    const currentRequestId = ++requestId;
    isLoading = true;
    loadError = '';

    try {
      const result = await fetchNotes(id);
      if (currentRequestId !== requestId) return;
      notes = sortNotes(result);
    } catch (error) {
      if (currentRequestId !== requestId) return;
      loadError = error instanceof Error ? error.message : 'We could not load notes.';
      console.error('Failed to load application notes:', error);
    } finally {
      if (currentRequestId === requestId) isLoading = false;
    }
  }

  $effect(() => {
    const id = applicationId;
    reloadKey;
    void loadNotes(id);
  });

  function openCreateDialog() {
    selectedNote = null;
    formKey += 1;
    isNoteDialogOpen = true;
  }

  function openEditDialog(note: Note) {
    selectedNote = note;
    formKey += 1;
    isNoteDialogOpen = true;
  }

  function openDeleteDialog(note: Note) {
    noteToDelete = note;
    isDeleteDialogOpen = true;
  }

  function handleSaved(saved: Note) {
    requestId += 1;
    isLoading = false;
    notes = sortNotes([
      saved,
      ...notes.filter((note) => note._id !== saved._id),
    ]);
    selectedNote = null;
    isNoteDialogOpen = false;
    toast.success('Note saved.');
  }

  async function confirmDeleteNote() {
    if (!noteToDelete) return;
    isDeletingNote = true;
    try {
      await deleteNote(noteToDelete._id);
      notes = notes.filter((note) => note._id !== noteToDelete?._id);
      noteToDelete = null;
      isDeleteDialogOpen = false;
      toast.success('Note deleted.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not delete this note.');
      console.error('Failed to delete application note:', error);
    } finally {
      isDeletingNote = false;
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
        }).format(date);
  }
</script>

<section class="panel notes-panel" aria-labelledby="notes-heading">
  <div class="panel-heading">
    <div>
      <p class="eyebrow"><span></span> Keep context close</p>
      <h2 id="notes-heading">Notes</h2>
    </div>
    <button class="primary-button" type="button" onclick={openCreateDialog}>
      + Add note
    </button>
  </div>

  {#if isLoading}
    <p class="status" role="status">Loading notes…</p>
  {:else if loadError}
    <div class="status error" role="alert">
      <p>{loadError}</p>
      <button class="text-button" type="button" onclick={() => (reloadKey += 1)}>
        Try again
      </button>
    </div>
  {:else if notes.length}
    <ul class="note-list">
      {#each notes as note (note._id)}
        <li class="note-item">
          <div class="note-heading">
            <span class="type-badge">{noteTypeLabels[note.noteType] ?? 'General'}</span>
            <time datetime={note.createdAt}>{formatDate(note.createdAt)}</time>
          </div>
          <p class="note-body">{note.body}</p>
          <div class="note-actions">
            <button class="text-button" type="button" onclick={() => openEditDialog(note)}>
              Edit
            </button>
            <button class="text-button delete-link" type="button" onclick={() => openDeleteDialog(note)}>
              Delete
            </button>
          </div>
        </li>
      {/each}
    </ul>
  {:else}
    <div class="empty-state">
      <strong>No notes yet.</strong>
      <p>Add a note to keep important details close to this application.</p>
    </div>
  {/if}
</section>

<Dialog
  id="application-note-form"
  title={selectedNote ? 'Edit note' : 'Add note'}
  description="Keep useful context connected to this application."
  bind:open={isNoteDialogOpen}
  closeOnBackdrop={!isSavingNote}
  closeOnEscape={!isSavingNote}
>
  {#key formKey}
    <NoteForm
      id="application-note"
      note={selectedNote}
      {applicationId}
      bind:isSaving={isSavingNote}
      onsaved={handleSaved}
    />
  {/key}

  {#snippet footer()}
    <div class="dialog-actions">
      <button
        class="secondary-button"
        type="button"
        onclick={() => (isNoteDialogOpen = false)}
        disabled={isSavingNote}
      >
        Cancel
      </button>
      <button
        class="primary-button"
        type="submit"
        form="application-note"
        disabled={isSavingNote}
      >
        {selectedNote ? 'Save changes' : 'Add note'}
      </button>
    </div>
  {/snippet}
</Dialog>

<Dialog
  id="delete-application-note"
  title="Delete note?"
  description={noteToDelete ? 'This note will be permanently removed.' : undefined}
  bind:open={isDeleteDialogOpen}
  closeOnBackdrop={!isDeletingNote}
  closeOnEscape={!isDeletingNote}
>
  <p class="delete-confirmation">This action cannot be undone.</p>
  {#snippet footer()}
    <div class="dialog-actions">
      <button
        class="secondary-button"
        type="button"
        onclick={() => (isDeleteDialogOpen = false)}
        disabled={isDeletingNote}
      >
        Cancel
      </button>
      <button
        class="delete-button"
        type="button"
        onclick={confirmDeleteNote}
        disabled={isDeletingNote}
      >
        {isDeletingNote ? 'Deleting…' : 'Delete note'}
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

  .note-list {
    display: grid;
    gap: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .note-item {
    display: grid;
    gap: 12px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: #fbfbf8;
  }

  .note-heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .type-badge {
    padding: 5px 8px;
    border-radius: 999px;
    background: #f4e9e4;
    color: var(--accent-dark);
    font-size: 10px;
    font-weight: 700;
  }

  time {
    color: var(--muted);
    font-size: 11px;
  }

  .note-body {
    margin: 0;
    color: var(--ink);
    font-size: 13px;
    line-height: 1.65;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .note-actions {
    display: flex;
    gap: 12px;
  }

  .text-button {
    padding: 2px 0;
    border: 0;
    border-bottom: 1px solid currentColor;
    background: none;
    color: var(--green);
    font: inherit;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
  }

  .text-button:hover {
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
  }
</style>
