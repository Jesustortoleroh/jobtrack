<script lang="ts">
  let { password }: { password: string } = $props();

  const hasMinLength = $derived(password.length >= 8);
  const hasUppercase = $derived(/[A-Z]/.test(password));
  const hasLowercase = $derived(/[a-z]/.test(password));
  const hasNumber = $derived(/\d/.test(password));

  const requirements = $derived([
    { label: 'At least 8 characters', met: hasMinLength },
    { label: 'One uppercase letter', met: hasUppercase },
    { label: 'One lowercase letter', met: hasLowercase },
    { label: 'One number', met: hasNumber },
  ]);
</script>

<ul class="password-checklist" aria-label="Password requirements" aria-live="polite">
  {#each requirements as requirement}
    <li class:met={requirement.met} class="requirement-pill">
      {#if requirement.met}
        <svg class="requirement-icon met-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m3.5 8.5 3 3 6-7" />
        </svg>
      {:else}
        <svg class="requirement-icon unmet-icon" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="3" />
        </svg>
      {/if}
      <span class="requirement-label">
        {requirement.label}
        <span class="screen-reader-only">{requirement.met ? ' — met' : ' — not met'}</span>
      </span>
    </li>
  {/each}
</ul>

<style>
  .password-checklist {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: -10px 0 0;
    padding: 0;
    list-style: none;
  }

  .requirement-pill {
    display: flex;
    align-items: center;
    min-width: 0;
    gap: 7px;
    padding: 8px 10px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: #f1f1ed;
    color: var(--muted);
    font-size: 11px;
    line-height: 1.4;
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease,
      color 0.2s ease;
  }

  .requirement-pill.met {
    border-color: #b7d7c0;
    background: #e8f3eb;
    color: #245d39;
  }

  .requirement-icon {
    width: 15px;
    height: 15px;
    flex: 0 0 15px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .met-icon {
    stroke-width: 2;
  }

  .unmet-icon {
    color: #858881;
    fill: currentColor;
    stroke: none;
  }

  .requirement-label {
    min-width: 0;
  }

  .screen-reader-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    clip-path: inset(50%);
  }

  @media (prefers-reduced-motion: reduce) {
    .requirement-pill {
      transition: none;
    }
  }
</style>
