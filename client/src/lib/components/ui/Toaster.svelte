<script lang="ts">
  import { fly } from 'svelte/transition';
  import { toast, toasts, type ToastVariant } from '../../toast';

  const labels: Record<ToastVariant, string> = {
    info: 'Information',
    success: 'Success',
    warning: 'Warning',
    error: 'Error',
  };
</script>

<div class="toaster" aria-label="Notifications">
  {#each $toasts as item (item.id)}
    <div
      class="toast"
      class:info={item.variant === 'info'}
      class:success={item.variant === 'success'}
      class:warning={item.variant === 'warning'}
      class:error={item.variant === 'error'}
      role={item.variant === 'error' ? 'alert' : 'status'}
      transition:fly={{ x: 32, duration: 200 }}
    >
      <span class="icon" aria-hidden="true">
        {#if item.variant === 'success'}
          <svg viewBox="0 0 20 20"><path d="m4 10 4 4 8-9" /></svg>
        {:else if item.variant === 'warning'}
          <svg viewBox="0 0 20 20"><path d="M10 3 2.5 17h15zM10 7v5M10 15v.1" /></svg>
        {:else if item.variant === 'error'}
          <svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5 5 15" /></svg>
        {:else}
          <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" /><path d="M10 9v5M10 6v.1" /></svg>
        {/if}
      </span>

      <div class="content">
        <strong>{item.title ?? labels[item.variant]}</strong>
        <p>{item.message}</p>
      </div>

      {#if item.dismissible}
        <button type="button" aria-label="Dismiss notification" onclick={() => toast.dismiss(item.id)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8" /></svg>
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .toaster {
    position: fixed;
    z-index: 1100;
    top: 20px;
    right: 20px;
    width: min(390px, calc(100vw - 32px));
    display: grid;
    gap: 10px;
    pointer-events: none;
  }

  .toast {
    --toast-color: #557085;
    padding: 15px 14px;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: start;
    gap: 12px;
    border: 1px solid var(--line);
    border-left: 4px solid var(--toast-color);
    border-radius: 4px;
    background: #fff;
    color: var(--ink);
    box-shadow: 0 14px 40px #22252225;
    pointer-events: auto;
  }

  .toast.success {
    --toast-color: #45805e;
  }

  .toast.warning {
    --toast-color: #b37719;
  }

  .toast.error {
    --toast-color: #b64c35;
  }

  .icon {
    width: 25px;
    height: 25px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: color-mix(in srgb, var(--toast-color) 13%, white);
    color: var(--toast-color);
  }

  .icon svg {
    width: 15px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }

  .content {
    min-width: 0;
  }

  strong {
    display: block;
    color: var(--ink);
    font-size: 12px;
    font-weight: 700;
  }

  p {
    margin: 3px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  button {
    width: 26px;
    height: 26px;
    padding: 5px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    cursor: pointer;
  }

  button:hover {
    background: #2225220d;
    color: var(--ink);
  }

  button:focus-visible {
    outline: 2px solid var(--toast-color);
    outline-offset: 1px;
  }

  button svg {
    width: 16px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-width: 1.6;
  }

  @media (max-width: 600px) {
    .toaster {
      top: 12px;
      right: 16px;
      left: 16px;
      width: auto;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .toast {
      transition: none;
    }
  }
</style>
