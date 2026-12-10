<script lang="ts">
  import { statusOptions, type Application } from '../applications';

  let {
    applications,
    onopen,
  }: {
    applications: Application[];
    onopen: (applicationId: string) => void;
  } = $props();

  const today = new Date().toISOString().slice(0, 10);

  function statusLabel(status: string) {
    return statusOptions.find((option) => option.value === status)?.label ?? status;
  }

  function dateOnly(value?: string | null) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }

  /** Dates are saved at noon UTC, so format them in UTC to show the same day everywhere. */
  function formatDate(value?: string | null) {
    if (!dateOnly(value)) return null;
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(value as string));
  }

  function dueState(application: Application) {
    const due = dateOnly(application.nextActionAt);
    if (!due || application.status === 'closed') return null;
    if (due < today) return { label: 'Overdue', tone: 'overdue' };
    if (due === today) return { label: 'Today', tone: 'today' };
    return null;
  }

  /** Lets a click anywhere on the row open it, without breaking links inside the row. */
  function handleRowClick(event: MouseEvent, applicationId: string) {
    if ((event.target as HTMLElement).closest('a')) return;
    onopen(applicationId);
  }
</script>

<div class="table-scroll">
  <table>
    <caption class="visually-hidden">
      Your applications. Select a company to open its details.
    </caption>
    <thead>
      <tr>
        <th scope="col">Company</th>
        <th scope="col">Role</th>
        <th scope="col">Status</th>
        <th scope="col" class="optional">Location</th>
        <th scope="col" class="optional">Applied</th>
        <th scope="col">Next action</th>
        <th scope="col">Due</th>
      </tr>
    </thead>
    <tbody>
      {#each applications as application (application._id)}
        {@const due = dueState(application)}
        <tr onclick={(event) => handleRowClick(event, application._id)}>
          <th scope="row">
            <a href={`#/applications/${application._id}`}>{application.company}</a>
          </th>
          <td>{application.jobTitle}</td>
          <td>
            <span class={`status-badge status-${application.status}`}>
              {statusLabel(application.status)}
            </span>
          </td>
          <td class="optional">{application.location || '—'}</td>
          <td class="optional nowrap">{formatDate(application.dateApplied) ?? '—'}</td>
          <td class="next-action">{application.nextAction || '—'}</td>
          <td class="nowrap">
            {formatDate(application.nextActionAt) ?? '—'}
            {#if due}
              <span class={`due-badge due-${due.tone}`}>{due.label}</span>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .table-scroll {
    overflow-x: auto;
    border: 1px solid #e4e4df;
    border-radius: 6px;
    background: #fff;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }

  thead th {
    padding: 12px 14px;
    border-bottom: 1px solid var(--line);
    background: #f8f7f1;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1px;
    text-align: left;
    text-transform: uppercase;
    white-space: nowrap;
  }

  tbody th,
  td {
    padding: 11px 14px;
    border-bottom: 1px solid #eeeee9;
    text-align: left;
    vertical-align: middle;
  }

  tbody tr:last-child th,
  tbody tr:last-child td {
    border-bottom: 0;
  }

  tbody tr {
    cursor: pointer;
    transition: background-color 0.15s ease;
  }

  tbody tr:hover {
    background: #faf9f5;
  }

  tbody th {
    font-weight: 700;
  }

  tbody th a {
    color: var(--ink);
    text-decoration: none;
  }

  tbody tr:hover th a,
  tbody th a:focus-visible {
    color: var(--accent-dark);
    text-decoration: underline;
  }

  tbody th a:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }

  .nowrap {
    white-space: nowrap;
  }

  .next-action {
    max-width: 260px;
    color: var(--muted);
  }

  .status-badge,
  .due-badge {
    display: inline-block;
    padding: 4px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
  }

  /* Same colors as the board cards. */
  .status-wishlist { background: #ecefec; color: #59635b; }
  .status-applied { background: #fff1c2; color: #815b00; }
  .status-interviewing { background: #dff3e7; color: #17633b; }
  .status-offer { background: #dceeff; color: #175489; }
  .status-closed { background: #fbe2df; color: #973e34; }

  .due-badge {
    margin-left: 6px;
  }

  .due-overdue { background: #f9e2da; color: #8c321e; }
  .due-today { background: #fbeedc; color: #7a4a0c; }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  @media (max-width: 700px) {
    .optional {
      display: none;
    }
  }
</style>
