<script lang="ts">
  type InputType = 'email' | 'password' | 'text' | 'url';
  type Autocomplete = 'current-password' | 'email' | 'name' | 'new-password' | 'off' | 'url';

  let {
    id,
    label,
    name = id,
    type = 'text',
    value = $bindable(''),
    autocomplete,
    placeholder,
    required = false,
    minlength,
    disabled = false,
    error,
  }: {
    id: string;
    label: string;
    name?: string;
    type?: InputType;
    value?: string;
    autocomplete?: Autocomplete;
    placeholder?: string;
    required?: boolean;
    minlength?: number;
    disabled?: boolean;
    error?: string;
  } = $props();
</script>

<label class="form-field" for={id}>
  <span>{label}</span>
  <input
    {id}
    {name}
    {type}
    bind:value
    {autocomplete}
    {placeholder}
    {required}
    {minlength}
    {disabled}
    aria-invalid={error ? 'true' : undefined}
    aria-describedby={error ? `${id}-error` : undefined}
  />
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

  input {
    width: 100%;
    min-height: 50px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: #fff;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  input::placeholder {
    color: #a1a39f;
  }

  input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px #e9674520;
    outline: none;
  }

  input:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }

  input[aria-invalid='true'] {
    border-color: var(--accent);
  }

  .validation-message {
    color: #8c321e;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
  }
</style>
