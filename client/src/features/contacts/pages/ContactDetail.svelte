<script lang="ts">
  import { onMount } from "svelte";
  import { push } from "svelte-spa-router";
  import HeaderNav from "../../../lib/components/navigation/HeaderNav.svelte";
  import Dialog from "../../../lib/components/ui/Dialog.svelte";
  import Input from "../../../lib/components/forms/Input.svelte";
  import Textarea from "../../../lib/components/forms/Textarea.svelte";
  import { authClient } from "../../../lib/auth-client";
  import { toast } from "../../../lib/toast";
  import { fromDateInputValue, lastContactedLabel, toDateInputValue } from "../contacts";

  function navigate(path: string) {
    const destination =
      path === "/signin" ? "/login" : path === "/signup" ? "/register" : path;
    void push(destination);
  }

  let {
    params = {},
    id = "",
    contactId: suppliedContactId = "",
    onNavigate = navigate,
  }: {
    params?: Record<string, string>;
    id?: string;
    contactId?: string;
    onNavigate?: (path: string) => void;
  } = $props();

  const contactId = $derived(id || suppliedContactId || params.id || "");

  type Application = {
    _id: string;
    company: string;
    jobTitle: string;
    status?: string;
  };
  type ContactNote = { _id: string; body: string; createdAt: string };
  type Contact = {
    _id: string;
    name: string;
    company?: string | null;
    jobTitle?: string | null;
    email?: string | null;
    phone?: string | null;
    linkedInUrl?: string | null;
    notes?: string | null;
    lastContactedAt?: string | null;
    applications: Application[];
    contactNotes: ContactNote[];
  };

  let isCheckingSession = $state(true);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let contact = $state<Contact | null>(null);
  let isEditDialogOpen = $state(false);
  let isDeleteDialogOpen = $state(false);
  let isSaving = $state(false);
  let isDeleting = $state(false);
  let name = $state("");
  let company = $state("");
  let jobTitle = $state("");
  let email = $state("");
  let phone = $state("");
  let linkedInUrl = $state("");
  let notes = $state("");
  let lastContactedDate = $state("");
  let nameError = $state("");
  let isMarkingContacted = $state(false);

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3000/api").replace(/\/$/, "");
  const formattedDate = (value: string) =>
    new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));

  function initials(name: string) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  }

  async function loadContact() {
    isLoading = true;
    hasLoadError = false;
    try {
      const response = await fetch(`${baseUrl()}/contacts/${encodeURIComponent(contactId)}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("contact request failed");
      contact = ((await response.json()) as { data: Contact }).data;
    } catch {
      hasLoadError = true;
      toast.error("We could not load this contact. Please try again.");
    } finally {
      isLoading = false;
    }
  }

  function openEditDialog() {
    if (!contact) return;
    name = contact.name;
    company = contact.company ?? "";
    jobTitle = contact.jobTitle ?? "";
    email = contact.email ?? "";
    phone = contact.phone ?? "";
    linkedInUrl = contact.linkedInUrl ?? "";
    notes = contact.notes ?? "";
    lastContactedDate = toDateInputValue(contact.lastContactedAt);
    nameError = "";
    isEditDialogOpen = true;
  }

  async function saveContact(event: SubmitEvent) {
    event.preventDefault();
    nameError = "";
    if (!name.trim()) {
      nameError = "Enter a contact name.";
      return;
    }

    isSaving = true;
    try {
      const response = await fetch(`${baseUrl()}/contacts/${encodeURIComponent(contactId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          company: company.trim() || null,
          jobTitle: jobTitle.trim() || null,
          email: email.trim() || null,
          phone: phone.trim() || null,
          linkedInUrl: linkedInUrl.trim() || null,
          notes: notes.trim() || null,
          // Keep the exact saved time unless the date was changed.
          lastContactedAt:
            lastContactedDate === toDateInputValue(contact?.lastContactedAt)
              ? (contact?.lastContactedAt ?? null)
              : fromDateInputValue(lastContactedDate),
        }),
      });
      if (!response.ok) throw new Error("contact update failed");

      isEditDialogOpen = false;
      await loadContact();
      toast.success("Contact updated.");
    } catch {
      toast.error("We could not update this contact. Please try again.");
    } finally {
      isSaving = false;
    }
  }

  async function markContactedToday() {
    if (!contact) return;
    isMarkingContacted = true;
    try {
      const lastContactedAt = new Date().toISOString();
      const response = await fetch(`${baseUrl()}/contacts/${encodeURIComponent(contactId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastContactedAt }),
      });
      if (!response.ok) throw new Error("contact update failed");

      contact.lastContactedAt = lastContactedAt;
      toast.success(`Marked ${contact.name} as contacted today.`);
    } catch {
      toast.error("We could not update this contact. Please try again.");
    } finally {
      isMarkingContacted = false;
    }
  }

  async function deleteContact() {
    isDeleting = true;
    try {
      const response = await fetch(`${baseUrl()}/contacts/${encodeURIComponent(contactId)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) throw new Error("contact deletion failed");

      toast.success("Contact deleted.");
      onNavigate("/contacts");
    } catch {
      toast.error("We could not delete this contact. Please try again.");
    } finally {
      isDeleting = false;
    }
  }

  onMount(async () => {
    try {
      const { data: session } = await authClient.getSession();
      if (!session) {
        onNavigate("/signin");
        return;
      }
      isCheckingSession = false;
      await loadContact();
    } catch {
      onNavigate("/signin");
    }
  });
</script>

{#if isCheckingSession}
  <main class="loading-state" aria-live="polite">Loading contact…</main>
{:else}
  <HeaderNav {onNavigate} />
  <main class="details-page">
    <button class="back-link" type="button" onclick={() => onNavigate("/contacts")}>← All contacts</button>

    {#if isLoading}
      <div class="loading-panel" aria-live="polite">Gathering contact details…</div>
    {:else if hasLoadError}
      <div class="retry-panel"><button type="button" onclick={loadContact}>Try again</button></div>
    {:else if contact}
      <section class="contact-hero" aria-labelledby="contact-name">
        <div class="avatar" aria-hidden="true">{initials(contact.name)}</div>
        <div>
          <p class="eyebrow"><span></span> Contact</p>
          <h1 id="contact-name">{contact.name}</h1>
          {#if contact.jobTitle || contact.company}<p class="role">{contact.jobTitle}{contact.jobTitle && contact.company ? " · " : ""}{contact.company}</p>{/if}
        </div>
        <div class="hero-actions">
          <button class="secondary-button" type="button" onclick={openEditDialog}>Edit contact</button>
          <button class="delete-button" type="button" onclick={() => (isDeleteDialogOpen = true)}>Delete</button>
        </div>
      </section>

      <div class="details-grid">
        <section class="panel" aria-labelledby="contact-info-title">
          <p class="eyebrow"><span></span> Contact information</p>
          <h2 id="contact-info-title">How to reach them</h2>
          <dl class="contact-info">
            <div class="last-contacted">
              <dt>Last contacted</dt>
              <dd>
                <span>
                  {lastContactedLabel(contact.lastContactedAt)}
                  {#if contact.lastContactedAt}<small>{formattedDate(contact.lastContactedAt)}</small>{/if}
                </span>
                <button class="mark-button" type="button" onclick={markContactedToday} disabled={isMarkingContacted}>
                  {isMarkingContacted ? "Saving…" : "Mark contacted today"}
                </button>
              </dd>
            </div>
            {#if contact.email}<div><dt>Email</dt><dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd></div>{/if}
            {#if contact.phone}<div><dt>Phone</dt><dd><a href={`tel:${contact.phone}`}>{contact.phone}</a></dd></div>{/if}
            {#if contact.linkedInUrl}<div><dt>LinkedIn</dt><dd><a href={contact.linkedInUrl} target="_blank" rel="noreferrer">View profile ↗</a></dd></div>{/if}
            {#if !contact.email && !contact.phone && !contact.linkedInUrl}<div class="empty"><dt>Contact details</dt><dd>No contact methods saved yet.</dd></div>{/if}
          </dl>
        </section>

        <section class="panel" aria-labelledby="linked-applications-title">
          <p class="eyebrow"><span></span> Connections</p>
          <h2 id="linked-applications-title">Linked applications</h2>
          {#if contact.applications.length}
            <div class="linked-list">
              {#each contact.applications as application}
                <button type="button" onclick={() => onNavigate(`/applications/${application._id}`)}>
                  <span><strong>{application.jobTitle}</strong><small>{application.company}</small></span><i>↗</i>
                </button>
              {/each}
            </div>
          {:else}
            <p class="empty-copy">No applications linked yet.</p>
          {/if}
        </section>

        {#if contact.notes || contact.contactNotes.length}
          <section class="panel notes-panel" aria-labelledby="notes-title">
            <p class="eyebrow"><span></span> Context</p>
            <h2 id="notes-title">Notes</h2>
            {#if contact.notes}<p class="saved-note">{contact.notes}</p>{/if}
            {#if contact.contactNotes.length}
              <div class="note-list">
                {#each contact.contactNotes as note}
                  <article><p>{note.body}</p><small>{formattedDate(note.createdAt)}</small></article>
                {/each}
              </div>
            {/if}
          </section>
        {/if}
      </div>
    {/if}
  </main>

  <Dialog
    id="edit-contact"
    title="Edit contact"
    description="Keep this person’s details and context up to date."
    bind:open={isEditDialogOpen}
    closeOnBackdrop={!isSaving}
    closeOnEscape={!isSaving}
  >
    <form id="edit-contact-form" class="contact-form" onsubmit={saveContact}>
      <Input id="edit-contact-name" label="Name" autocomplete="name" placeholder="Jordan Lee" required bind:value={name} error={nameError} disabled={isSaving} />
      <div class="form-row">
        <Input id="edit-contact-company" label="Company" placeholder="Northstar" bind:value={company} disabled={isSaving} />
        <Input id="edit-contact-job-title" label="Job title" placeholder="Recruiter" bind:value={jobTitle} disabled={isSaving} />
      </div>
      <div class="form-row">
        <Input id="edit-contact-email" label="Email" type="email" autocomplete="email" placeholder="jordan@example.com" bind:value={email} disabled={isSaving} />
        <Input id="edit-contact-phone" label="Phone" placeholder="(555) 123-4567" bind:value={phone} disabled={isSaving} />
      </div>
      <Input id="edit-contact-linkedin" label="LinkedIn URL" placeholder="https://linkedin.com/in/jordanlee" bind:value={linkedInUrl} disabled={isSaving} />
      <label class="date-field" for="edit-contact-last-contacted">
        <span>Last contacted</span>
        <input
          id="edit-contact-last-contacted"
          type="date"
          max={toDateInputValue(new Date())}
          bind:value={lastContactedDate}
          disabled={isSaving}
        />
      </label>
      <Textarea id="edit-contact-notes" label="Notes" placeholder="How you met, next steps, or useful context…" maxlength={5000} bind:value={notes} disabled={isSaving} />
    </form>
    {#snippet footer()}
      <div class="dialog-actions">
        <button class="secondary-button" type="button" onclick={() => (isEditDialogOpen = false)} disabled={isSaving}>Cancel</button>
        <button class="primary-button" type="submit" form="edit-contact-form" disabled={isSaving}>{isSaving ? "Saving…" : "Save changes"}</button>
      </div>
    {/snippet}
  </Dialog>

  <Dialog
    id="delete-contact"
    title="Delete contact?"
    description={`This will permanently remove ${contact?.name ?? "this contact"}. Linked applications will not be deleted.`}
    bind:open={isDeleteDialogOpen}
    closeOnBackdrop={!isDeleting}
    closeOnEscape={!isDeleting}
  >
    <p class="delete-dialog-copy">Any notes that reference this contact will remain, but will no longer be connected to it.</p>
    {#snippet footer()}
      <div class="dialog-actions">
        <button class="secondary-button" type="button" onclick={() => (isDeleteDialogOpen = false)} disabled={isDeleting}>Cancel</button>
        <button class="delete-button" type="button" onclick={deleteContact} disabled={isDeleting}>{isDeleting ? "Deleting…" : "Delete contact"}</button>
      </div>
    {/snippet}
  </Dialog>
{/if}

<style>
  .loading-state { min-height: 100vh; display: grid; place-items: center; color: var(--muted); font-size: 13px; }
  .details-page { width: min(1000px, calc(100% - 80px)); margin: auto; padding: 54px 0 110px; }
  .back-link { padding: 4px 0; border: 0; border-bottom: 1px solid var(--ink); background: none; cursor: pointer; font-size: 12px; font-weight: 700; }
  .back-link:hover { color: var(--accent); }
  .contact-hero { margin: 52px 0 58px; display: flex; align-items: center; gap: 22px; }
  .hero-actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
  .avatar { width: 82px; height: 82px; display: grid; place-items: center; flex: 0 0 auto; border-radius: 50%; background: #f0dfd8; color: var(--accent-dark); font: 600 21px "Manrope"; }
  h1 { font-size: clamp(48px, 6vw, 76px); }
  .eyebrow { margin: 0 0 12px; }
  .role { margin: 14px 0 0; color: var(--muted); font-size: 15px; }
  .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  .panel { min-width: 0; padding: 28px; border: 1px solid var(--line); background: #fbfbf8; }
  .panel h2 { font: 600 24px "Manrope"; letter-spacing: -1px; }
  .contact-info { margin: 26px 0 0; border-top: 1px solid var(--line); }
  .contact-info > div { padding: 15px 0; border-bottom: 1px solid var(--line); }
  dt { margin-bottom: 5px; color: var(--muted); font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.2px; }
  dd { margin: 0; font-size: 13px; }
  dd a { color: var(--ink); overflow-wrap: anywhere; }
  dd a:hover { color: var(--accent-dark); }
  .last-contacted dd { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
  .last-contacted small { display: block; margin-top: 3px; color: var(--muted); font-size: 11px; }
  .mark-button { padding: 8px 12px; border: 1px solid var(--line); border-radius: 3px; background: #fff; cursor: pointer; font-size: 12px; font-weight: 700; }
  .mark-button:hover:not(:disabled) { border-color: var(--accent); color: var(--accent-dark); }
  .mark-button:disabled { cursor: wait; opacity: 0.65; }
  .date-field { display: grid; gap: 9px; }
  .date-field span { color: var(--ink); font-size: 12px; font-weight: 700; }
  .date-field input { width: 100%; min-height: 50px; padding: 0 14px; border: 1px solid var(--line); border-radius: 3px; background: #fff; color: var(--ink); font: inherit; font-size: 14px; }
  .date-field input:focus { outline: none; border-color: var(--accent); }
  .linked-list { margin-top: 26px; border-top: 1px solid var(--line); }
  .linked-list button { width: 100%; padding: 15px 0; display: flex; align-items: center; justify-content: space-between; gap: 14px; border: 0; border-bottom: 1px solid var(--line); background: none; cursor: pointer; text-align: left; }
  .linked-list button:hover strong { color: var(--accent-dark); }
  .linked-list strong, .linked-list small { display: block; }
  .linked-list strong { font-size: 13px; }
  .linked-list small { margin-top: 4px; color: var(--muted); font-size: 11px; }
  .linked-list i { color: var(--accent); font-style: normal; }
  .notes-panel { grid-column: 1 / -1; }
  .saved-note { margin: 24px 0 0; color: var(--muted); font-size: 14px; line-height: 1.7; white-space: pre-wrap; }
  .note-list { margin-top: 22px; border-top: 1px solid var(--line); }
  .note-list article { padding: 16px 0; border-bottom: 1px solid var(--line); }
  .note-list p { margin: 0; font-size: 13px; line-height: 1.6; white-space: pre-wrap; }
  .note-list small { display: block; margin-top: 8px; color: var(--muted); font-size: 11px; }
  .empty-copy, .empty dd { margin: 26px 0 0; color: var(--muted); font-size: 13px; }
  .empty dd { margin: 0; }
  .loading-panel, .retry-panel { margin-top: 28px; padding: 60px 24px; border: 1px solid var(--line); color: var(--muted); text-align: center; font-size: 13px; }
  .retry-panel button { border: 0; border-bottom: 1px solid currentColor; background: none; cursor: pointer; color: var(--ink); font-size: 12px; font-weight: 700; }
  .contact-form { display: grid; gap: 18px; }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 12px; }
  .primary-button, .secondary-button, .delete-button { border-radius: 3px; cursor: pointer; padding: 13px 16px; font-size: 13px; font-weight: 700; }
  .primary-button { border: 0; background: var(--accent); color: #fff; }
  .primary-button:hover:not(:disabled) { background: var(--accent-dark); }
  .secondary-button { border: 1px solid var(--line); background: transparent; color: var(--ink); }
  .secondary-button:hover:not(:disabled) { border-color: var(--ink); }
  .delete-button { border: 1px solid #bf4c34; background: transparent; color: #a73a24; }
  .delete-button:hover:not(:disabled) { background: #a73a24; color: #fff; }
  .primary-button:disabled, .secondary-button:disabled, .delete-button:disabled { cursor: wait; opacity: .65; }
  .delete-dialog-copy { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.6; }
  @media (max-width: 700px) { .details-page { width: min(100% - 36px, 1000px); padding: 38px 0 80px; } .contact-hero { margin: 42px 0; align-items: flex-start; flex-wrap: wrap; } .hero-actions { width: 100%; margin-left: 0; } .avatar { width: 62px; height: 62px; font-size: 16px; } .details-grid, .form-row { grid-template-columns: 1fr; } .notes-panel { grid-column: auto; } .panel { padding: 22px 18px; } }
</style>
