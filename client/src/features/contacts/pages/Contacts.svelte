<script lang="ts">
  import { onMount } from "svelte";
  import { push } from "svelte-spa-router";
  import HeaderNav from "../../../lib/components/navigation/HeaderNav.svelte";
  import Dialog from "../../../lib/components/ui/Dialog.svelte";
  import Input from "../../../lib/components/forms/Input.svelte";
  import Textarea from "../../../lib/components/forms/Textarea.svelte";
  import { authClient } from "../../../lib/auth-client";
  import { toast } from "../../../lib/toast";
  import { lastContactedLabel } from "../contacts";

  function navigate(path: string) {
    const destination =
      path === "/signin" ? "/login" : path === "/signup" ? "/register" : path;
    void push(destination);
  }

  let {
    onNavigate = navigate,
  }: {
    onNavigate?: (path: string) => void;
  } = $props();

  type Contact = {
    _id: string;
    name: string;
    company?: string | null;
    jobTitle?: string | null;
    email?: string | null;
    phone?: string | null;
    linkedInUrl?: string | null;
    lastContactedAt?: string | null;
  };

  let isCheckingSession = $state(true);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let search = $state("");
  let contacts = $state<Contact[]>([]);
  let isContactDialogOpen = $state(false);
  let isCreatingContact = $state(false);
  let name = $state("");
  let company = $state("");
  let jobTitle = $state("");
  let email = $state("");
  let phone = $state("");
  let linkedInUrl = $state("");
  let notes = $state("");
  let nameError = $state("");

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3000/api").replace(
      /\/$/,
      "",
    );

  const filteredContacts = $derived(
    contacts.filter((contact) => {
      const query = search.trim().toLocaleLowerCase();
      return (
        !query ||
        `${contact.name} ${contact.company ?? ""} ${contact.email ?? ""}`
          .toLocaleLowerCase()
          .includes(query)
      );
    }),
  );

  function initials(name: string) {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  }

  async function loadContacts() {
    isLoading = true;
    hasLoadError = false;
    try {
      const response = await fetch(`${baseUrl()}/contacts`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("contacts request failed");
      contacts = ((await response.json()) as { data: Contact[] }).data;
    } catch {
      hasLoadError = true;
      toast.error("We could not load your contacts. Please try again.");
    } finally {
      isLoading = false;
    }
  }

  function resetContactForm() {
    name = "";
    company = "";
    jobTitle = "";
    email = "";
    phone = "";
    linkedInUrl = "";
    notes = "";
    nameError = "";
  }

  function openContactDialog() {
    resetContactForm();
    isContactDialogOpen = true;
  }

  function handleDialogClose() {
    if (!isCreatingContact) resetContactForm();
  }

  async function createContact(event: SubmitEvent) {
    event.preventDefault();
    nameError = "";
    if (!name.trim()) {
      nameError = "Enter a contact name.";
      return;
    }

    isCreatingContact = true;
    try {
      const response = await fetch(`${baseUrl()}/contacts`, {
        method: "POST",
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
        }),
      });
      if (!response.ok) throw new Error("contact creation failed");

      isContactDialogOpen = false;
      await loadContacts();
      toast.success("Contact added.");
    } catch {
      toast.error("We could not add this contact. Please try again.");
    } finally {
      isCreatingContact = false;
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
      await loadContacts();
    } catch {
      onNavigate("/signin");
    }
  });
</script>

{#if isCheckingSession}
  <main class="loading-state" aria-live="polite">Loading your contacts…</main>
{:else}
  <HeaderNav {onNavigate} />
  <main class="contacts-page">
    <section class="intro" aria-labelledby="contacts-title">
      <div>
        <p class="eyebrow"><span></span> Your network</p>
        <h1 id="contacts-title">Keep people<br /><em>close.</em></h1>
        <p class="lede">
          The recruiters, hiring managers, and connections supporting your
          search.
        </p>
      </div>
      <button
        class="back-link"
        type="button"
        onclick={() => onNavigate("/dashboard")}
      >
        ← Back to dashboard
      </button>
    </section>

    <div class="contact-tools">
      <label class="search-field" for="contact-search">
        <span class="sr-only">Search contacts by name or company</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="5.5"></circle><path d="m15 15 5 5"
          ></path>
        </svg>
        <input
          id="contact-search"
          type="search"
          placeholder="Search by name or company"
          bind:value={search}
        />
      </label>
      <button class="primary-button" type="button" onclick={openContactDialog}>
        Add contact <span aria-hidden="true">＋</span>
      </button>
    </div>

    {#if isLoading}
      <div class="loading-panel" aria-live="polite">
        Gathering your contacts…
      </div>
    {:else if hasLoadError}
      <div class="retry-panel">
        <button type="button" onclick={loadContacts}>Try again</button>
      </div>
    {:else if filteredContacts.length}
      <p class="result-count">
        {filteredContacts.length}
        {filteredContacts.length === 1 ? "contact" : "contacts"}
      </p>
      <section class="contacts-grid" aria-label="Contacts">
        {#each filteredContacts as contact}
          <article class="contact-card">
            <a class="contact-card-link" href={`/contacts/${contact._id}`} onclick={(event) => { event.preventDefault(); onNavigate(`/contacts/${contact._id}`); }}>
              <div class="avatar" aria-hidden="true">{initials(contact.name)}</div>
              <div class="contact-main">
                <h2>{contact.name}</h2>
                {#if contact.jobTitle || contact.company}<p>{contact.jobTitle}{contact.jobTitle && contact.company ? " · " : ""}{contact.company}</p>{/if}
                <p class="last-contacted" class:never={!contact.lastContactedAt}>{lastContactedLabel(contact.lastContactedAt)}</p>
              </div>
              <div class="contact-details">
                {#if contact.email}<span>{contact.email}</span>{/if}
                {#if contact.phone}<span>{contact.phone}</span>{/if}
                {#if contact.linkedInUrl}<span>LinkedIn</span>{/if}
                <i>View details ↗</i>
              </div>
            </a>
          </article>
        {/each}
      </section>
    {:else}
      <section class="empty-state">
        <strong>
          {contacts.length ? "No matches found." : "Your network starts here."}
        </strong>
        <p>
          {contacts.length
            ? "Try a different name or company."
            : "Add a contact while you work with recruiters and hiring teams."}
        </p>
        {#if !contacts.length}
          <button
            class="primary-button"
            type="button"
            onclick={openContactDialog}
          >
            Add your first contact <span aria-hidden="true">＋</span>
          </button>
        {/if}
      </section>
    {/if}
  </main>

  <Dialog
    id="create-contact"
    title="Add a contact"
    description="Save a recruiter, hiring manager, referral, or other helpful connection."
    bind:open={isContactDialogOpen}
    closeOnBackdrop={!isCreatingContact}
    closeOnEscape={!isCreatingContact}
    onclose={handleDialogClose}
  >
    <form
      id="create-contact-form"
      class="contact-form"
      onsubmit={createContact}
    >
      <Input
        id="contact-name"
        label="Name"
        autocomplete="name"
        placeholder="Jordan Lee"
        required
        bind:value={name}
        error={nameError}
        disabled={isCreatingContact}
      />
      <div class="form-row">
        <Input
          id="contact-company"
          label="Company"
          placeholder="Northstar"
          bind:value={company}
          disabled={isCreatingContact}
        />
        <Input
          id="contact-job-title"
          label="Job title"
          placeholder="Recruiter"
          bind:value={jobTitle}
          disabled={isCreatingContact}
        />
      </div>
      <div class="form-row">
        <Input
          id="contact-email"
          label="Email"
          type="email"
          autocomplete="email"
          placeholder="jordan@example.com"
          bind:value={email}
          disabled={isCreatingContact}
        />
        <Input
          id="contact-phone"
          label="Phone"
          placeholder="(555) 123-4567"
          bind:value={phone}
          disabled={isCreatingContact}
        />
      </div>
      <Input
        id="contact-linkedin"
        label="LinkedIn URL"
        placeholder="https://linkedin.com/in/jordanlee"
        bind:value={linkedInUrl}
        disabled={isCreatingContact}
      />
      <Textarea
        id="contact-notes"
        label="Notes"
        placeholder="How you met, next steps, or useful context…"
        maxlength={5000}
        bind:value={notes}
        disabled={isCreatingContact}
      />
    </form>
    {#snippet footer()}
      <div class="dialog-actions">
        <button
          class="secondary-button"
          type="button"
          onclick={() => (isContactDialogOpen = false)}
          disabled={isCreatingContact}
        >
          Cancel
        </button>
        <button
          class="primary-button"
          type="submit"
          form="create-contact-form"
          disabled={isCreatingContact}
        >
          {isCreatingContact ? "Adding…" : "Add contact"}
        </button>
      </div>
    {/snippet}
  </Dialog>
{/if}

<style>
  .loading-state {
    min-height: 100vh;
    display: grid;
    place-items: center;
    color: var(--muted);
    font-size: 13px;
  }
  .contacts-page {
    width: min(1180px, calc(100% - 80px));
    margin: auto;
    padding: 76px 0 110px;
  }
  .intro {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 32px;
    margin-bottom: 46px;
  }
  h1 {
    font-size: clamp(58px, 7vw, 92px);
  }
  .lede {
    max-width: 500px;
    margin: 24px 0 0;
    color: var(--muted);
    font-size: 15px;
    line-height: 1.7;
  }
  .back-link {
    padding: 4px 0;
    border: 0;
    border-bottom: 1px solid var(--ink);
    background: none;
    cursor: pointer;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }
  .back-link:hover {
    color: var(--accent);
  }
  .contact-tools {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .search-field {
    width: min(100%, 520px);
    padding: 14px 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    border: 1px solid var(--line);
    background: #fbfbf8;
  }
  .search-field:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px #e9674520;
  }
  .search-field svg {
    width: 19px;
    fill: none;
    stroke: var(--muted);
    stroke-width: 1.8;
  }
  .search-field input {
    width: 100%;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
  }
  .result-count {
    margin: 32px 0 14px;
    color: var(--muted);
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1.2px;
  }
  .contacts-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
  }
  .contact-main .last-contacted { margin-top: 6px; color: var(--accent-dark); font-size: 11px; font-weight: 700; }
  .contact-main .last-contacted.never { color: var(--muted); font-weight: 400; }
  .contact-card {
    min-width: 0;
    border: 1px solid var(--line);
    background: #fbfbf8;
  }
  .contact-card-link { min-height: 100%; padding: 24px; display: grid; grid-template-columns: 46px minmax(0, 1fr); gap: 15px; color: inherit; text-decoration: none; }
  .contact-card:hover { border-color: #bdbdb3; box-shadow: 0 8px 20px #22252208; }
  .contact-card:hover h2, .contact-card:hover .contact-details i { color: var(--accent-dark); }
  .avatar {
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: #f0dfd8;
    color: var(--accent-dark);
    font-size: 12px;
    font-weight: 700;
  }
  .contact-main {
    min-width: 0;
    align-self: center;
  }
  .contact-main h2 {
    font: 600 18px "Manrope";
    letter-spacing: -0.7px;
  }
  .contact-main p {
    margin: 4px 0 0;
    color: var(--muted);
    font-size: 12px;
  }
  .contact-details {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: 9px 16px;
    padding-top: 18px;
    border-top: 1px solid var(--line);
  }
  .contact-details span {
    overflow-wrap: anywhere;
    color: var(--muted);
    font-size: 12px;
  }
  .contact-details i { margin-left: auto; color: var(--accent); font-size: 12px; font-style: normal; font-weight: 700; }
  .retry-panel {
    margin-top: 25px;
    text-align: center;
  }
  .retry-panel button {
    border: 0;
    border-bottom: 1px solid currentColor;
    background: none;
    cursor: pointer;
    color: var(--ink);
    font-size: 12px;
    font-weight: 700;
  }
  .loading-panel,
  .empty-state {
    margin-top: 25px;
    padding: 60px 24px;
    border: 1px solid var(--line);
    color: var(--muted);
    text-align: center;
    font-size: 13px;
  }
  .empty-state strong {
    display: block;
    color: var(--ink);
    font-size: 15px;
  }
  .empty-state p {
    margin: 7px 0 0;
  }
  .primary-button {
    border: 0;
    border-radius: 3px;
    cursor: pointer;
    padding: 14px 17px;
    background: var(--accent);
    color: #fff;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
  }
  .primary-button:hover:not(:disabled) {
    background: var(--accent-dark);
  }
  .primary-button:disabled,
  .secondary-button:disabled {
    cursor: wait;
    opacity: 0.65;
  }
  .empty-state .primary-button {
    margin-top: 24px;
  }
  .contact-form {
    display: grid;
    gap: 18px;
  }
  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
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
    .contacts-page {
      width: min(100% - 36px, 1180px);
      padding: 58px 0 80px;
    }
    .intro {
      display: block;
    }
    .back-link {
      margin-top: 26px;
    }
    .contacts-grid,
    .form-row {
      grid-template-columns: 1fr;
    }
    .contact-tools {
      align-items: stretch;
      flex-direction: column;
    }
    .search-field {
      width: 100%;
    }
    .contact-tools .primary-button {
      align-self: start;
    }
  }
</style>
