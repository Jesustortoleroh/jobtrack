<script lang="ts">
  import type { ApplicationStatus } from '../applications';

  export interface ApplicationCardData {
    company: string;
    jobTitle: string;
    location?: string | null;
    status: ApplicationStatus;
    dateApplied?: string | Date | null;
    nextAction?: string | null;
    nextActionAt?: string | Date | null;
  }

  let { application }: { application: ApplicationCardData } = $props();

  const statusLabels: Record<ApplicationStatus, string> = {
    wishlist: 'Wishlist',
    applied: 'Applied',
    interviewing: 'Interviewing',
    offer: 'Offer',
    closed: 'Closed',
  };

  function formatDate(value?: string | Date | null) {
    if (!value) return 'No date set';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'No date set';

    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }
</script>

<article class="application-card">
  <div class="card-heading">
    <span class="company-mark" aria-hidden="true">
      {application.company.trim().slice(0, 1).toUpperCase() || '?'}
    </span>
    <div class="company-info">
      <h3>{application.company}</h3>
      <p>{application.jobTitle}</p>
    </div>
    <span class={`status-badge status-${application.status}`}>
      {statusLabels[application.status]}
    </span>
  </div>

  <div class="application-meta">
    {#if application.location}
      <p class="meta-item">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M16 8.3c0 4.1-6 9.2-6 9.2S4 12.4 4 8.3a6 6 0 1 1 12 0Z" />
          <circle cx="10" cy="8" r="2" />
        </svg>
        <span>{application.location}</span>
      </p>
    {/if}
    <p class="meta-item">
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <rect x="3.5" y="5" width="13" height="12" rx="1.5" />
        <path d="M6.5 3.5v3M13.5 3.5v3M3.5 8.5h13" />
      </svg>
      <span>Date applied · {formatDate(application.dateApplied)}</span>
    </p>
  </div>

  {#if application.nextAction}
    <div class="next-action">
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <rect x="3.5" y="5" width="13" height="12" rx="1.5" />
        <path d="M6.5 3.5v3M13.5 3.5v3M3.5 8.5h13" />
      </svg>
      <div class="next-action-copy">
        <span>{application.nextAction}</span>
        <time>{formatDate(application.nextActionAt)}</time>
      </div>
    </div>
  {/if}
</article>

<style>
  .application-card {
    display: grid;
    gap: 16px;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    padding: 18px;
    border: 1px solid var(--line, #e4e4df);
    border-radius: 8px;
    background: #fff;
    box-shadow: 0 4px 12px #30332d08;
    transition:
      transform 0.2s ease,
      box-shadow 0.2s ease,
      border-color 0.2s ease;
  }

  .application-card:hover {
    transform: translateY(-3px);
    border-color: #e8b5a5;
    box-shadow: 0 12px 25px #30332d14;
  }

  .card-heading {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .company-mark {
    display: grid;
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
    place-items: center;
    border-radius: 8px;
    background: #f4e9e4;
    color: var(--accent-dark);
    font: 700 15px 'Manrope', sans-serif;
  }

  .company-info {
    min-width: 0;
  }

  h3 {
    overflow: hidden;
    margin: 0 0 4px;
    color: var(--ink);
    font: 700 14px 'Manrope', sans-serif;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .company-info p {
    overflow: hidden;
    margin: 0;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status-badge {
    flex: 0 0 auto;
    margin-left: auto;
    padding: 5px 8px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
  }

  .status-wishlist {
    background: #ecefec;
    color: #59635b;
  }

  .status-applied {
    background: #fff1c2;
    color: #815b00;
  }

  .status-interviewing {
    background: #dff3e7;
    color: #17633b;
  }

  .status-offer {
    background: #dceeff;
    color: #175489;
  }

  .status-closed {
    background: #fbe2df;
    color: #973e34;
  }

  .application-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 9px 16px;
  }

  .meta-item {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    margin: 0;
    color: var(--muted);
    font-size: 11px;
    line-height: 1.4;
  }

  .meta-item span {
    overflow-wrap: anywhere;
  }

  .meta-item svg,
  .next-action > svg {
    width: 15px;
    height: 15px;
    flex: 0 0 15px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.4;
  }

  .next-action {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid var(--line, #eeeee9);
    color: var(--accent-dark);
  }

  .next-action-copy {
    display: flex;
    flex: 1;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
    color: var(--muted);
    font-size: 11px;
  }

  .next-action-copy span {
    overflow-wrap: anywhere;
  }

  .next-action time {
    flex: 0 0 auto;
    color: var(--ink);
    font-weight: 600;
    white-space: nowrap;
  }

  @media (max-width: 420px) {
    .application-card {
      padding: 14px;
    }

    .card-heading {
      gap: 9px;
    }

    .status-badge {
      padding: 4px 6px;
      font-size: 9px;
    }

    .next-action-copy {
      flex-direction: column;
      gap: 4px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .application-card {
      transition: none;
    }

    .application-card:hover {
      transform: none;
    }
  }
</style>
