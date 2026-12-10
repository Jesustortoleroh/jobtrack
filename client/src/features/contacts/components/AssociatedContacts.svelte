<script lang="ts">
  import Dialog from '../../../lib/components/ui/Dialog.svelte';
  import { toast } from '../../../lib/toast';
  import {
    linkContactToApplication,
    unlinkContactFromApplication,
    type Contact,
  } from '../contacts';

  let {
    applicationId,
    associatedContacts = $bindable([]),
    allContacts = [],
    isLoadingContacts = false,
    contactsLoadError = '',
    onRetryContacts,
  }: {
    applicationId: string;
    associatedContacts?: Contact[];
    allContacts?: Contact[];
    isLoadingContacts?: boolean;
    contactsLoadError?: string;
    onRetryContacts?: () => void | Promise<void>;
  } = $props();

  let isDialogOpen = $state(false);
  let linkingContactId = $state('');
  let unlinkingContactId = $state('');

  const availableContacts = $derived(
    allContacts.filter(
      (contact) => !associatedContacts.some((linked) => linked._id === contact._id),
    ),
  );

  async function linkContact(contact: Contact) {
    linkingContactId = contact._id;
    try {
      const linked = await linkContactToApplication(applicationId, contact._id);
      associatedContacts = [...associatedContacts, linked];
      isDialogOpen = false;
      toast.success(`${contact.name} linked to this application.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not link this contact.');
      console.error('Failed to link contact to application:', error);
    } finally {
      linkingContactId = '';
    }
  }

  async function unlinkContact(contact: Contact) {
    unlinkingContactId = contact._id;
    try {
      await unlinkContactFromApplication(applicationId, contact._id);
      associatedContacts = associatedContacts.filter((item) => item._id !== contact._id);
      toast.success(`${contact.name} unlinked from this application.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not unlink this contact.');
      console.error('Failed to unlink contact from application:', error);
    } finally {
      unlinkingContactId = '';
    }
  }
</script>

<section class="panel contacts-panel" aria-labelledby="associated-contacts-heading">
  <div class="panel-heading">
    <div>
      <p class="eyebrow"><span></span> Your network</p>
      <h2 id="associated-contacts-heading">Associated contacts</h2>
    </div>
    <button class="primary-button" type="button" onclick={() => (isDialogOpen = true)}>
      + Add Contact
    </button>
  </div>

  {#if isLoadingContacts && !associatedContacts.length}
    <p class="status" role="status">Loading contacts…</p>
  {:else if contactsLoadError && !associatedContacts.length}
    <div class="status error" role="alert">
      <p>{contactsLoadError}</p>
      {#if onRetryContacts}
        <button class="text-button" type="button" onclick={onRetryContacts}>Try again</button>
      {/if}
    </div>
  {:else if associatedContacts.length}
    {#if contactsLoadError}
      <p class="inline-error" role="status">{contactsLoadError}</p>
    {/if}
    <ul class="contact-list">
      {#each associatedContacts as contact (contact._id)}
        <li class="contact-card">
          <div class="contact-copy">
            <h3>{contact.name}</h3>
            {#if contact.jobTitle || contact.company}
              <p class="role">
                {contact.jobTitle}{contact.jobTitle && contact.company ? ' · ' : ''}{contact.company}
              </p>
            {/if}
            <div class="contact-details">
              {#if contact.email}
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              {/if}
              {#if contact.phone}
                <a href={`tel:${contact.phone}`}>{contact.phone}</a>
              {/if}
              {#if contact.linkedInUrl}
                <a href={contact.linkedInUrl} target="_blank" rel="noopener noreferrer">
                  LinkedIn ↗
                </a>
              {/if}
            </div>
          </div>
          <button
            class="unlink-button"
            type="button"
            onclick={() => unlinkContact(contact)}
            disabled={Boolean(unlinkingContactId)}
          >
            {unlinkingContactId === contact._id ? 'Unlinking…' : 'Unlink'}
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="empty-state">No contacts are associated with this application yet.</p>
  {/if}
</section>

<Dialog
  id="associated-contacts"
  title="Add a contact"
  description="Choose someone from your network to link to this application."
  bind:open={isDialogOpen}
>
  {#if isLoadingContacts}
    <p class="status" role="status">Loading your contacts…</p>
  {:else if contactsLoadError}
    <div class="status error" role="alert">
      <p>{contactsLoadError}</p>
      {#if onRetryContacts}
        <button class="text-button" type="button" onclick={onRetryContacts}>Try again</button>
      {/if}
    </div>
  {:else if allContacts.length}
    {#if availableContacts.length}
      <ul class="chooser-list">
        {#each allContacts as contact (contact._id)}
          {@const isLinked = associatedContacts.some((item) => item._id === contact._id)}
          <li class="chooser-item">
            <div>
              <strong>{contact.name}</strong>
              {#if contact.jobTitle || contact.company}
                <small>
                  {contact.jobTitle}{contact.jobTitle && contact.company ? ' · ' : ''}{contact.company}
                </small>
              {/if}
              {#if contact.email}<small>{contact.email}</small>{/if}
            </div>
            {#if isLinked}
              <span class="linked-label">Linked</span>
            {:else}
              <button
                class="text-button"
                type="button"
                onclick={() => linkContact(contact)}
                disabled={Boolean(linkingContactId)}
              >
                {linkingContactId === contact._id ? 'Linking…' : 'Link'}
              </button>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty-state">All your contacts are already linked to this application.</p>
    {/if}
  {:else}
    <div class="empty-state">
      <strong>Your network is empty.</strong>
      <p>Add contacts first, then link them to this application.</p>
    </div>
  {/if}

  {#snippet footer()}
    <div class="dialog-actions">
      <button class="secondary-button" type="button" onclick={() => (isDialogOpen = false)}>
        Done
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
    margin-bottom: 22px;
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
  .secondary-button {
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
    white-space: nowrap;
  }

  .primary-button:hover:not(:disabled) {
    background: var(--accent-dark);
  }

  .secondary-button {
    border: 1px solid var(--line);
    background: #fff;
    color: var(--ink);
  }

  .contact-list,
  .chooser-list {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .contact-card {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 4px;
    background: #fbfbf8;
  }

  .contact-copy {
    min-width: 0;
  }

  h3 {
    margin: 0;
    font: 600 15px 'Manrope', sans-serif;
  }

  .role {
    margin: 5px 0 0;
    color: var(--muted);
    font-size: 12px;
  }

  .contact-details {
    display: flex;
    flex-wrap: wrap;
    gap: 7px 14px;
    margin-top: 12px;
  }

  .contact-details a {
    color: var(--muted);
    font-size: 11px;
    overflow-wrap: anywhere;
    text-decoration-color: var(--line);
    text-underline-offset: 3px;
  }

  .contact-details a:hover {
    color: var(--accent-dark);
  }

  .unlink-button {
    flex: 0 0 auto;
    padding: 3px 0;
    border: 0;
    border-bottom: 1px solid currentColor;
    background: none;
    color: #8c321e;
    cursor: pointer;
    font-size: 11px;
    font-weight: 700;
  }

  .unlink-button:disabled {
    cursor: wait;
    opacity: 0.6;
  }

  .chooser-list {
    max-height: min(52vh, 430px);
    overflow-y: auto;
  }

  .chooser-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 13px 0;
    border-bottom: 1px solid var(--line);
  }

  .chooser-item > div {
    display: grid;
    gap: 4px;
    min-width: 0;
  }

  .chooser-item strong {
    font-size: 13px;
  }

  .chooser-item small {
    color: var(--muted);
    font-size: 11px;
    overflow-wrap: anywhere;
  }

  .text-button {
    flex: 0 0 auto;
    padding: 2px 0;
    border: 0;
    border-bottom: 1px solid currentColor;
    background: none;
    color: var(--green);
    cursor: pointer;
    font-size: 11px;
    font-weight: 700;
  }

  .text-button:hover {
    color: var(--accent-dark);
  }

  .text-button:disabled {
    cursor: wait;
    opacity: 0.6;
  }

  .linked-label {
    flex: 0 0 auto;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
  }

  .empty-state,
  .status {
    margin: 0;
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

  .inline-error {
    margin: -5px 0 12px;
    color: var(--muted);
    font-size: 11px;
  }

  .error .text-button {
    margin-top: 10px;
  }

  .dialog-actions {
    display: flex;
    justify-content: flex-end;
  }

  @media (max-width: 600px) {
    .panel {
      padding: 19px;
    }

    .contact-card {
      gap: 10px;
      padding: 13px;
    }
  }
</style>
