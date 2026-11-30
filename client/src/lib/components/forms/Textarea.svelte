<script lang="ts">
  let {
    id,
    label,
    name = id,
    value = $bindable(''),
    placeholder,
    required = false,
    minlength,
    maxlength,
    rows = 4,
    disabled = false,
    error,
  }: {
    id: string;
    label: string;
    name?: string;
    value?: string;
    placeholder?: string;
    required?: boolean;
    minlength?: number;
    maxlength?: number;
    rows?: number;
    disabled?: boolean;
    error?: string;
  } = $props();
</script>

<label class="form-field" for={id}>
  <span>{label}</span>
  <textarea
    {id}
    {name}
    bind:value
    {placeholder}
    {required}
    {minlength}
    {maxlength}
    {rows}
    {disabled}
    aria-invalid={error ? 'true' : undefined}
    aria-describedby={error ? `${id}-error` : undefined}
  ></textarea>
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

  textarea {
    width: 100%;
    min-height: 112px;
    padding: 14px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    line-height: 1.5;
    resize: vertical;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  textarea::placeholder {
    color: #a1a39f;
  }

  textarea:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px #e9674520;
    outline: none;
  }

  textarea:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }

  textarea[aria-invalid='true'] {
    border-color: var(--accent);
  }

  .validation-message {
    color: #8c321e;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
  }
</style>
