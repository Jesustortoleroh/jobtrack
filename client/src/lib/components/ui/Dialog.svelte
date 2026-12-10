<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    id,
    title,
    description,
    open = $bindable(false),
    closeLabel = 'Close dialog',
    closeOnBackdrop = true,
    closeOnEscape = true,
    children,
    footer,
    onclose,
  }: {
    id: string;
    title: string;
    description?: string;
    open?: boolean;
    closeLabel?: string;
    closeOnBackdrop?: boolean;
    closeOnEscape?: boolean;
    children: Snippet;
    footer?: Snippet;
    onclose?: () => void;
  } = $props();

  let dialog: HTMLDialogElement;

  $effect(() => {
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  });

  function requestClose() {
    open = false;
  }

  function handleClose() {
    open = false;
    onclose?.();
  }

  function handleCancel(event: Event) {
    if (!closeOnEscape) {
      event.preventDefault();
    }
  }

  function handleBackdropClick(event: MouseEvent) {
    if (closeOnBackdrop && event.target === dialog) {
      requestClose();
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={`${id}-title`}
  aria-describedby={description ? `${id}-description` : undefined}
  onclose={handleClose}
  oncancel={handleCancel}
  onclick={handleBackdropClick}
>
  <div class="dialog-panel">
    <header>
      <div>
        <h2 id={`${id}-title`}>{title}</h2>
        {#if description}
          <p id={`${id}-description`}>{description}</p>
        {/if}
      </div>
      <button class="close-button" type="button" aria-label={closeLabel} onclick={requestClose}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m5 5 10 10M15 5 5 15" />
        </svg>
      </button>
    </header>

    <div class="dialog-body">
      {@render children()}
    </div>

    {#if footer}
      <footer>
        {@render footer()}
      </footer>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    width: min(560px, calc(100% - 32px));
    max-height: calc(100vh - 32px);
    padding: 0;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--ink);
    box-shadow: 0 24px 70px #22252235;
  }

  dialog::backdrop {
    background: #22252280;
    backdrop-filter: blur(2px);
  }

  .dialog-panel {
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 32px);
    overflow: hidden;
    background: var(--paper, #f8f7f1);
  }

  header {
    padding: 24px 24px 20px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
    border-bottom: 1px solid var(--line);
  }

  h2 {
    margin: 0;
    font: 700 22px 'Manrope', sans-serif;
    letter-spacing: -0.5px;
  }

  p {
    margin: 8px 0 0;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.5;
  }

  .close-button {
    width: 34px;
    height: 34px;
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    border: 1px solid var(--line);
    border-radius: 50%;
    background: transparent;
    color: var(--ink);
    cursor: pointer;
    transition: border-color 0.2s ease, color 0.2s ease, background 0.2s ease;
  }

  .close-button:hover {
    border-color: var(--accent);
    background: #e9674510;
    color: var(--accent);
  }

  .close-button:focus-visible {
    outline: 3px solid #e9674535;
    outline-offset: 2px;
  }

  .close-button svg {
    width: 16px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-width: 1.7;
  }

  .dialog-body {
    flex: 1 1 auto;
    min-height: 0;
    padding: 24px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* Reset the site-wide footer styles in app.css, which are meant for the landing page. */
  footer {
    flex: 0 0 auto;
    width: auto;
    min-height: 0;
    margin: 0;
    display: block;
    padding: 18px 24px;
    border-top: 1px solid var(--line);
    background: #ffffff70;
  }

  :global(.dialog-actions) {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
  }

  @media (max-width: 600px) {
    dialog {
      width: min(100% - 20px, 560px);
      max-height: calc(100vh - 20px);
    }

    .dialog-panel {
      max-height: calc(100vh - 20px);
    }

    header,
    .dialog-body,
    footer {
      padding-left: 18px;
      padding-right: 18px;
    }

    :global(.dialog-actions) {
      flex-direction: column;
      align-items: stretch;
    }

    :global(.dialog-actions > button) {
      width: 100%;
    }
  }
</style>
