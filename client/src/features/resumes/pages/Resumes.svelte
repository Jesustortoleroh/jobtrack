<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import HeaderNav from '../../../lib/components/navigation/HeaderNav.svelte';
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import Input from '../../../lib/components/forms/Input.svelte';
  import Textarea from '../../../lib/components/forms/Textarea.svelte';
  import { toast } from '../../../lib/toast';
  import {
    deleteResume,
    emptyResumeForm,
    fetchResumes,
    formatFileSize,
    removeResumeFile,
    RESUME_FILE_ACCEPT,
    resumeFileUrl,
    safeLink,
    saveResume,
    toResumeFormValues,
    uploadResumeFile,
    validateResumeFile,
    validateResumeForm,
    type LibraryResume,
    type ResumeFormValues,
  } from '../resumes';

  let resumes = $state<LibraryResume[]>([]);
  let isLoading = $state(true);
  let loadError = $state('');

  // Add / edit dialog. editingResume is null when adding a new resume.
  let isFormOpen = $state(false);
  let editingResume = $state<LibraryResume | null>(null);
  let form = $state<ResumeFormValues>({ ...emptyResumeForm });
  let formErrors = $state<Partial<Record<keyof ResumeFormValues, string>>>({});
  let saveError = $state('');
  let isSaving = $state(false);

  // File picker. selectedFile is a new file waiting to upload; removeFile clears the saved one.
  let fileInput = $state<HTMLInputElement | null>(null);
  let selectedFile = $state<File | null>(null);
  let removeFile = $state(false);
  let fileError = $state('');
  let isDraggingFile = $state(false);

  /** The already-uploaded file shown in the dialog, unless the user chose to remove or replace it. */
  const currentFileName = $derived(
    !selectedFile && !removeFile ? (editingResume?.fileName ?? null) : null,
  );

  // Delete dialog
  let resumeToDelete = $state<LibraryResume | null>(null);
  let isDeleteOpen = $state(false);
  let isDeleting = $state(false);

  // The server sorts by name then version, so versions of the same resume end up together.
  const resumeGroups = $derived.by(() => {
    const groups: { name: string; versions: LibraryResume[] }[] = [];
    for (const resume of resumes) {
      const last = groups.at(-1);
      if (last && last.name === resume.name) last.versions.push(resume);
      else groups.push({ name: resume.name, versions: [resume] });
    }
    return groups;
  });

  const deleteBlocked = $derived((resumeToDelete?.applicationCount ?? 0) > 0);

  function navigate(path: string) {
    void push(path);
  }

  async function loadResumes() {
    isLoading = true;
    loadError = '';
    try {
      resumes = await fetchResumes();
    } catch (error) {
      loadError = error instanceof Error ? error.message : 'We could not load your resumes.';
    } finally {
      isLoading = false;
    }
  }

  /** Opens the form empty, for an existing resume, or with a name filled in to add a new version. */
  function openForm(resume: LibraryResume | null = null, name = '') {
    editingResume = resume;
    form = resume ? toResumeFormValues(resume) : { ...emptyResumeForm, name };
    formErrors = {};
    saveError = '';
    selectedFile = null;
    removeFile = false;
    fileError = '';
    isFormOpen = true;
  }

  function fileBadge(fileName?: string | null) {
    return fileName?.split('.').pop()?.toUpperCase().slice(0, 4) || 'FILE';
  }

  function chooseFile(file: File | undefined) {
    if (!file) return;
    fileError = validateResumeFile(file);
    if (fileError) return;
    selectedFile = file;
    removeFile = false;
  }

  function handleFileChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    chooseFile(input.files?.[0]);
    // Clear the input so picking the same file again still fires a change.
    input.value = '';
  }

  function handleFileDrop(event: DragEvent) {
    event.preventDefault();
    isDraggingFile = false;
    if (isSaving) return;
    chooseFile(event.dataTransfer?.files[0]);
  }

  function clearFile() {
    fileError = '';
    if (selectedFile) selectedFile = null;
    else removeFile = true;
  }

  async function submitForm(event: SubmitEvent) {
    event.preventDefault();
    saveError = '';
    formErrors = validateResumeForm(form);
    if (Object.keys(formErrors).length || fileError) return;

    const wasEditing = Boolean(editingResume);
    isSaving = true;
    try {
      const saved = await saveResume(form, editingResume?._id);
      // If the file step fails, saving again should update this resume rather than add a copy.
      editingResume = { ...editingResume, ...saved };

      try {
        if (selectedFile) {
          await uploadResumeFile(saved._id, selectedFile);
        } else if (removeFile && editingResume.fileName) {
          await removeResumeFile(saved._id);
        }
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Please try again.';
        saveError = `The resume details were saved, but the file was not: ${reason}`;
        return;
      }

      isFormOpen = false;
      toast.success(wasEditing ? 'Resume updated.' : 'Resume added.');
      // Reload so the application counts and sort order stay correct.
      await loadResumes();
    } catch (error) {
      saveError = error instanceof Error ? error.message : 'We could not save this resume.';
    } finally {
      isSaving = false;
    }
  }

  function openDelete(resume: LibraryResume) {
    resumeToDelete = resume;
    isDeleteOpen = true;
  }

  async function confirmDelete() {
    if (!resumeToDelete) return;
    isDeleting = true;
    try {
      await deleteResume(resumeToDelete._id);
      resumes = resumes.filter((resume) => resume._id !== resumeToDelete?._id);
      isDeleteOpen = false;
      toast.success('Resume deleted.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not delete this resume.');
    } finally {
      isDeleting = false;
    }
  }

  function formatDate(value?: string) {
    if (!value) return '';
    return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function usageLabel(count = 0) {
    if (!count) return 'Not used yet';
    return `Used in ${count} ${count === 1 ? 'application' : 'applications'}`;
  }

  onMount(loadResumes);
</script>

<HeaderNav onNavigate={navigate} />

<main class="resumes-page">
  <div class="page-heading">
    <div>
      <p class="eyebrow"><span></span> Your materials</p>
      <h1>Resumes</h1>
      <p class="lede">Keep every version in one place and see where each one was sent.</p>
    </div>
    <button class="primary-button" type="button" onclick={() => openForm()}>
      Add resume <span aria-hidden="true">＋</span>
    </button>
  </div>

  {#if isLoading}
    <div class="message-panel" aria-live="polite">Loading your resumes…</div>
  {:else if loadError}
    <div class="message-panel" role="alert">
      <p>{loadError}</p>
      <button class="text-button" type="button" onclick={loadResumes}>Try again</button>
    </div>
  {:else if !resumes.length}
    <section class="message-panel empty-state">
      <strong>Your resume library is empty.</strong>
      <p>Add a resume so you can pick it when you save an application.</p>
      <button class="primary-button" type="button" onclick={() => openForm()}>
        Add your first resume <span aria-hidden="true">＋</span>
      </button>
    </section>
  {:else}
    <p class="result-count">
      {resumes.length}
      {resumes.length === 1 ? 'resume' : 'resumes'}
    </p>
    <div class="resume-groups">
      {#each resumeGroups as group (group.name)}
        <section class="resume-group" aria-label={group.name}>
          <header class="group-header">
            <h2>{group.name}</h2>
            <button class="text-button" type="button" onclick={() => openForm(null, group.name)}>
              Add version <span aria-hidden="true">＋</span>
            </button>
          </header>

          <ul class="version-list">
            {#each group.versions as resume (resume._id)}
              <li class="version">
                <div class="version-main">
                  <span class="version-badge">{resume.version}</span>
                  <span class="usage" class:in-use={resume.applicationCount}>
                    {usageLabel(resume.applicationCount)}
                  </span>
                  {#if resume.updatedAt}
                    <span class="updated">Updated {formatDate(resume.updatedAt)}</span>
                  {/if}
                </div>
                {#if resume.notes}
                  <p class="notes">{resume.notes}</p>
                {/if}
                <div class="version-actions">
                  {#if resume.fileName}
                    <a class="file-link" href={resumeFileUrl(resume._id)} target="_blank" rel="noreferrer">
                      {resume.fileName}<span class="sr-only"> (opens in a new tab)</span> ↗
                    </a>
                  {:else if safeLink(resume.fileUrl)}
                    <a class="file-link" href={safeLink(resume.fileUrl)} target="_blank" rel="noreferrer">
                      Open file<span class="sr-only"> for {resume.name} {resume.version} (opens in a new tab)</span> ↗
                    </a>
                  {:else}
                    <span class="no-file">No file attached</span>
                  {/if}
                  <button class="text-button" type="button" onclick={() => openForm(resume)}>
                    Edit<span class="sr-only"> {resume.name} {resume.version}</span>
                  </button>
                  <button class="text-button danger" type="button" onclick={() => openDelete(resume)}>
                    Delete<span class="sr-only"> {resume.name} {resume.version}</span>
                  </button>
                </div>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {/if}
</main>

<Dialog
  id="resume-form"
  title={editingResume ? 'Edit resume' : 'Add a resume'}
  description="Give each version a short label so you can tell them apart later."
  bind:open={isFormOpen}
  closeOnBackdrop={!isSaving}
  closeOnEscape={!isSaving}
>
  <form id="resume-form-fields" class="resume-form" onsubmit={submitForm} novalidate>
    <div class="form-row">
      <Input
        id="resume-name"
        label="Name"
        placeholder="Software engineer"
        required
        bind:value={form.name}
        error={formErrors.name}
        disabled={isSaving}
      />
      <Input
        id="resume-version"
        label="Version"
        placeholder="v2 or Frontend focus"
        required
        bind:value={form.version}
        error={formErrors.version}
        disabled={isSaving}
      />
    </div>
    <div class="file-field">
      <span class="file-label" id="resume-file-label">Resume file (optional)</span>
      <input
        bind:this={fileInput}
        id="resume-file"
        class="sr-only"
        type="file"
        accept={RESUME_FILE_ACCEPT}
        aria-labelledby="resume-file-label"
        aria-describedby={fileError ? 'resume-file-error' : 'resume-file-hint'}
        onchange={handleFileChange}
        disabled={isSaving}
      />

      {#if selectedFile || currentFileName}
        <div class="chosen-file">
          <span class="file-icon" aria-hidden="true">{fileBadge(selectedFile?.name ?? currentFileName)}</span>
          <div class="chosen-file-text">
            <strong>{selectedFile?.name ?? currentFileName}</strong>
            <span>
              {#if selectedFile}
                {formatFileSize(selectedFile.size)} · ready to upload
              {:else}
                {formatFileSize(editingResume?.fileSize)} · saved
              {/if}
            </span>
          </div>
          <div class="chosen-file-actions">
            <button class="text-button" type="button" onclick={() => fileInput?.click()} disabled={isSaving}>
              Replace
            </button>
            <button class="text-button danger" type="button" onclick={clearFile} disabled={isSaving}>
              Remove
            </button>
          </div>
        </div>
      {:else}
        <div
          class="drop-zone"
          class:is-dragging={isDraggingFile}
          role="group"
          aria-labelledby="resume-file-label"
          ondragover={(event) => {
            event.preventDefault();
            isDraggingFile = true;
          }}
          ondragleave={() => (isDraggingFile = false)}
          ondrop={handleFileDrop}
        >
          <p>Drag a file here, or</p>
          <button class="secondary-button" type="button" onclick={() => fileInput?.click()} disabled={isSaving}>
            Browse files
          </button>
          <p class="file-hint" id="resume-file-hint">PDF or Word document, up to 5 MB</p>
          {#if removeFile}
            <button class="text-button" type="button" onclick={() => (removeFile = false)} disabled={isSaving}>
              Undo remove
            </button>
          {/if}
        </div>
      {/if}

      {#if fileError}
        <span class="file-error" id="resume-file-error" role="alert">{fileError}</span>
      {/if}
    </div>
    <Textarea
      id="resume-notes"
      label="Notes (optional)"
      placeholder="What makes this version different?"
      maxlength={5000}
      bind:value={form.notes}
      disabled={isSaving}
    />
    {#if saveError}
      <p class="save-error" role="alert">{saveError}</p>
    {/if}
  </form>
  {#snippet footer()}
    <div class="dialog-actions">
      <button class="secondary-button" type="button" onclick={() => (isFormOpen = false)} disabled={isSaving}>
        Cancel
      </button>
      <button class="primary-button" type="submit" form="resume-form-fields" disabled={isSaving}>
        {#if isSaving}Saving…{:else if editingResume}Save changes{:else}Add resume{/if}
      </button>
    </div>
  {/snippet}
</Dialog>

<Dialog
  id="delete-resume"
  title={deleteBlocked ? 'This resume is in use' : 'Delete this resume?'}
  bind:open={isDeleteOpen}
  closeOnBackdrop={!isDeleting}
  closeOnEscape={!isDeleting}
>
  {#if resumeToDelete}
    {#if deleteBlocked}
      <p>
        <strong>{resumeToDelete.name} ({resumeToDelete.version})</strong> is linked to
        {resumeToDelete.applicationCount}
        {resumeToDelete.applicationCount === 1 ? 'application' : 'applications'}. Choose a different
        resume on {resumeToDelete.applicationCount === 1 ? 'that application' : 'those applications'} first,
        then you can delete it.
      </p>
    {:else}
      <p>
        <strong>{resumeToDelete.name} ({resumeToDelete.version})</strong> will be removed from your library.
        This can't be undone.
      </p>
    {/if}
  {/if}
  {#snippet footer()}
    <div class="dialog-actions">
      <button class="secondary-button" type="button" onclick={() => (isDeleteOpen = false)} disabled={isDeleting}>
        {deleteBlocked ? 'Close' : 'Cancel'}
      </button>
      {#if !deleteBlocked}
        <button class="danger-button" type="button" onclick={confirmDelete} disabled={isDeleting}>
          {isDeleting ? 'Deleting…' : 'Delete resume'}
        </button>
      {/if}
    </div>
  {/snippet}
</Dialog>

<style>
  .resumes-page {
    width: min(1100px, calc(100% - 64px));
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

  .result-count {
    margin: 0 0 14px;
    color: var(--muted);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }

  .resume-groups {
    display: grid;
    gap: 18px;
  }

  .resume-group {
    border: 1px solid var(--line);
    background: #fbfbf8;
  }

  .group-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 18px 24px;
    border-bottom: 1px solid var(--line);
  }

  .group-header h2 {
    margin: 0;
    font: 600 20px 'Manrope', sans-serif;
    letter-spacing: -0.7px;
    overflow-wrap: anywhere;
  }

  .version-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .version {
    display: grid;
    gap: 10px;
    padding: 18px 24px;
  }

  .version + .version {
    border-top: 1px solid var(--line);
  }

  .version-main {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
  }

  .version-badge {
    padding: 4px 10px;
    border-radius: 999px;
    background: #f0dfd8;
    color: var(--accent-dark);
    font-size: 12px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .usage,
  .updated {
    color: var(--muted);
    font-size: 12px;
  }

  .usage.in-use {
    color: var(--ink);
    font-weight: 700;
  }

  .notes {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  .version-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;
  }

  .file-link {
    color: var(--accent);
    font-size: 12px;
    font-weight: 700;
    text-decoration: none;
  }

  .file-link:hover {
    color: var(--accent-dark);
    text-decoration: underline;
  }

  .text-button {
    padding: 4px 0;
    border: 0;
    border-bottom: 1px solid currentColor;
    background: none;
    color: var(--ink);
    cursor: pointer;
    font-size: 12px;
    font-weight: 700;
  }

  .text-button:hover {
    color: var(--accent);
  }

  .text-button.danger {
    color: #a73a24;
  }

  .message-panel {
    padding: 60px 24px;
    border: 1px solid var(--line);
    color: var(--muted);
    font-size: 13px;
    text-align: center;
  }

  .message-panel p {
    margin: 0 0 12px;
  }

  .empty-state strong {
    display: block;
    color: var(--ink);
    font-size: 15px;
  }

  .empty-state p {
    margin: 7px 0 24px;
  }

  .primary-button,
  .danger-button {
    padding: 14px 17px;
    border: 0;
    border-radius: 3px;
    background: var(--accent);
    color: #fff;
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
  }

  .primary-button:hover:not(:disabled) {
    background: var(--accent-dark);
  }

  .danger-button {
    background: #a73a24;
  }

  .danger-button:hover:not(:disabled) {
    background: #8a2e1c;
  }

  .secondary-button {
    padding: 13px 16px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: transparent;
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
  }

  .secondary-button:hover:not(:disabled) {
    border-color: var(--ink);
  }

  button:disabled {
    cursor: wait;
    opacity: 0.65;
  }

  .resume-form {
    display: grid;
    gap: 18px;
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }

  .no-file {
    color: var(--muted);
    font-size: 12px;
  }

  .file-field {
    display: grid;
    gap: 9px;
  }

  .file-label {
    color: var(--ink);
    font-size: 12px;
    font-weight: 700;
  }

  .drop-zone {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 22px 16px;
    border: 1px dashed var(--line);
    border-radius: 3px;
    background: #fff;
    text-align: center;
    transition: border-color 0.2s ease, background 0.2s ease;
  }

  .drop-zone.is-dragging {
    border-color: var(--accent);
    background: #fbf3ef;
  }

  .drop-zone p {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
  }

  .drop-zone .file-hint {
    font-size: 12px;
  }

  .chosen-file {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 14px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
  }

  .file-icon {
    flex: none;
    padding: 8px 6px;
    border-radius: 3px;
    background: #f0dfd8;
    color: var(--accent-dark);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.5px;
  }

  .chosen-file-text {
    display: grid;
    flex: 1;
    min-width: 0;
    gap: 2px;
  }

  .chosen-file-text strong {
    font-size: 13px;
    overflow-wrap: anywhere;
  }

  .chosen-file-text span {
    color: var(--muted);
    font-size: 12px;
  }

  .chosen-file-actions {
    display: flex;
    gap: 16px;
  }

  .file-error {
    color: #a73a24;
    font-size: 12px;
    font-weight: 700;
  }

  .save-error {
    margin: 0;
    color: #a73a24;
    font-size: 13px;
    font-weight: 700;
  }

  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  @media (max-width: 700px) {
    .resumes-page {
      width: min(100% - 36px, 1100px);
      padding: 40px 0 80px;
    }

    .page-heading {
      flex-direction: column;
      align-items: start;
    }

    .form-row {
      grid-template-columns: 1fr;
    }

    .group-header,
    .version {
      padding: 16px 18px;
    }
  }
</style>
