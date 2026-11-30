<script lang="ts">
  type InputType = 'email' | 'password' | 'text';
  type Autocomplete = 'current-password' | 'email' | 'name' | 'new-password';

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
  />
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
</style>
