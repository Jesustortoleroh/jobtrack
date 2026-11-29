<script lang="ts">
  type SelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
  };

  let {
    id,
    label,
    options,
    name = id,
    value = $bindable(''),
    placeholder,
    required = false,
    disabled = false,
    error,
  }: {
    id: string;
    label: string;
    options: SelectOption[];
    name?: string;
    value?: string;
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    error?: string;
  } = $props();
</script>

<label class="form-field" for={id}>
  <span>{label}</span>
  <select
    {id}
    {name}
    bind:value
    {required}
    {disabled}
    aria-invalid={error ? 'true' : undefined}
    aria-describedby={error ? `${id}-error` : undefined}
  >
    {#if placeholder}
      <option value="" disabled>{placeholder}</option>
    {/if}
    {#each options as option (option.value)}
      <option value={option.value} disabled={option.disabled}>{option.label}</option>
    {/each}
  </select>
  {#if error}
    <span class="validation-message" id={`${id}-error`} role="alert">{error}</span>
  {/if}
</label>

<style>
  .form-field {
    display: grid;
    gap: 9px;
  }

  span {
    color: var(--ink);
    font-size: 12px;
    font-weight: 700;
  }

  select {
    width: 100%;
    min-height: 50px;
    padding: 0 38px 0 14px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  select:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px #e9674520;
    outline: none;
  }

  select:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }

  select[aria-invalid='true'] {
    border-color: var(--accent);
  }

  .validation-message {
    color: #8c321e;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
  }
</style>
