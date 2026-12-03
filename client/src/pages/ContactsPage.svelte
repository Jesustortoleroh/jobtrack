<script lang="ts">
  import { onMount } from "svelte";
  import HeaderNav from "../lib/components/navigation/HeaderNav.svelte";
  import { authClient } from "../lib/auth-client";
  import { toast } from "../lib/toast";

  let { onNavigate }: { onNavigate: (path: string) => void } = $props();

  type Contact = {
    _id: string;
    name: string;
    company?: string | null;
    jobTitle?: string | null;
    email?: string | null;
    phone?: string | null;
    linkedInUrl?: string | null;
  };

  let isCheckingSession = $state(true);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let search = $state("");
  let contacts = $state<Contact[]>([]);

  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3000/api").replace(/\/$/, "");

  const filteredContacts = $derived(
    contacts.filter((contact) => {
      const query = search.trim().toLocaleLowerCase();
      return !query || `${contact.name} ${contact.company ?? ""}`.toLocaleLowerCase().includes(query);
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
      const response = await fetch(`${baseUrl()}/contacts`, { credentials: "include" });
      if (!response.ok) throw new Error("contacts request failed");
      contacts = ((await response.json()) as { data: Contact[] }).data;
    } catch {
      hasLoadError = true;
      toast.error("We could not load your contacts. Please try again.");
    } finally {
      isLoading = false;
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
        <p class="lede">The recruiters, hiring managers, and connections supporting your search.</p>
      </div>
      <button class="back-link" type="button" onclick={() => onNavigate("/dashboard")}>← Back to dashboard</button>
    </section>

    <label class="search-field" for="contact-search">
      <span class="sr-only">Search contacts by name or company</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"></circle><path d="m15 15 5 5"></path></svg>
      <input id="contact-search" type="search" placeholder="Search by name or company" bind:value={search} />
    </label>

    {#if isLoading}
      <div class="loading-panel" aria-live="polite">Gathering your contacts…</div>
    {:else if hasLoadError}
      <div class="retry-panel"><button type="button" onclick={loadContacts}>Try again</button></div>
    {:else if filteredContacts.length}
      <p class="result-count">{filteredContacts.length} {filteredContacts.length === 1 ? "contact" : "contacts"}</p>
      <section class="contacts-grid" aria-label="Contacts">
        {#each filteredContacts as contact}
          <article class="contact-card">
            <div class="avatar" aria-hidden="true">{initials(contact.name)}</div>
            <div class="contact-main">
              <h2>{contact.name}</h2>
              {#if contact.jobTitle || contact.company}<p>{contact.jobTitle}{contact.jobTitle && contact.company ? " · " : ""}{contact.company}</p>{/if}
            </div>
            <div class="contact-details">
              {#if contact.email}<a href={`mailto:${contact.email}`}>{contact.email}</a>{/if}
              {#if contact.phone}<a href={`tel:${contact.phone}`}>{contact.phone}</a>{/if}
              {#if contact.linkedInUrl}<a href={contact.linkedInUrl} target="_blank" rel="noreferrer">LinkedIn ↗</a>{/if}
            </div>
          </article>
        {/each}
      </section>
    {:else}
      <section class="empty-state">
        <strong>{contacts.length ? "No matches found." : "Your network starts here."}</strong>
        <p>{contacts.length ? "Try a different name or company." : "Add a contact while you work with recruiters and hiring teams."}</p>
      </section>
    {/if}
  </main>
{/if}

<style>
  .loading-state { min-height: 100vh; display: grid; place-items: center; color: var(--muted); font-size: 13px; }
  .contacts-page { width: min(1180px, calc(100% - 80px)); margin: auto; padding: 76px 0 110px; }
  .intro { display: flex; align-items: end; justify-content: space-between; gap: 32px; margin-bottom: 46px; }
  h1 { font-size: clamp(58px, 7vw, 92px); }
  .lede { max-width: 500px; margin: 24px 0 0; color: var(--muted); font-size: 15px; line-height: 1.7; }
  .back-link { padding: 4px 0; border: 0; border-bottom: 1px solid var(--ink); background: none; cursor: pointer; font-size: 12px; font-weight: 700; white-space: nowrap; }
  .back-link:hover { color: var(--accent); }
  .search-field { width: min(100%, 520px); padding: 14px 16px; display: flex; align-items: center; gap: 10px; border: 1px solid var(--line); background: #fbfbf8; }
  .search-field:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px #e9674520; }
  .search-field svg { width: 19px; fill: none; stroke: var(--muted); stroke-width: 1.8; }
  .search-field input { width: 100%; border: 0; outline: 0; background: transparent; color: var(--ink); font: inherit; font-size: 14px; }
  .result-count { margin: 32px 0 14px; color: var(--muted); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.2px; }
  .contacts-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
  .contact-card { min-width: 0; padding: 24px; display: grid; grid-template-columns: 46px minmax(0, 1fr); gap: 15px; border: 1px solid var(--line); background: #fbfbf8; }
  .avatar { width: 46px; height: 46px; display: grid; place-items: center; border-radius: 50%; background: #f0dfd8; color: var(--accent-dark); font-size: 12px; font-weight: 700; }
  .contact-main { min-width: 0; align-self: center; }
  .contact-main h2 { font: 600 18px "Manrope"; letter-spacing: -.7px; }
  .contact-main p { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
  .contact-details { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 9px 16px; padding-top: 18px; border-top: 1px solid var(--line); }
  .contact-details a { overflow-wrap: anywhere; color: var(--muted); font-size: 12px; text-decoration: none; }
  .contact-details a:hover { color: var(--accent-dark); text-decoration: underline; }
  .retry-panel { margin-top: 25px; text-align: center; }
  .retry-panel button { border: 0; border-bottom: 1px solid currentColor; background: none; cursor: pointer; color: var(--ink); font-size: 12px; font-weight: 700; }
  .loading-panel, .empty-state { margin-top: 25px; padding: 60px 24px; border: 1px solid var(--line); color: var(--muted); text-align: center; font-size: 13px; }
  .empty-state strong { display: block; color: var(--ink); font-size: 15px; }
  .empty-state p { margin: 7px 0 0; }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
  @media (max-width: 700px) { .contacts-page { width: min(100% - 36px, 1180px); padding: 58px 0 80px; } .intro { display: block; } .back-link { margin-top: 26px; } .contacts-grid { grid-template-columns: 1fr; } }
</style>
