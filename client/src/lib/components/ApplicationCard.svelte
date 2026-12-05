<script lang="ts">
  export type ApplicationCardData = {
    company: string;
    jobTitle: string;
    location?: string | null;
    nextAction?: string | null;
    nextActionAt?: string | Date | null;
  };

  let { application }: { application: ApplicationCardData } = $props();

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
  </div>

  {#if application.location}
    <p class="location">
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M16 8.3c0 4.1-6 9.2-6 9.2S4 12.4 4 8.3a6 6 0 1 1 12 0Z" />
        <circle cx="10" cy="8" r="2" />
      </svg>
      {application.location}
    </p>
  {/if}

  <div class="next-action">
    <span>{application.nextAction || 'Next action'}</span>
    <time>{formatDate(application.nextActionAt)}</time>
  </div>
</article>

<style>
  .application-card {
    display: grid;
    gap: 18px;
    padding: 18px;
    border: 1px solid #e4e4df;
    border-radius: 5px;
    background: #fff;
    box-shadow: 0 4px 12px #30332d08;
    transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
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
    border-radius: 4px;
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
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .location {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    color: var(--muted);
    font-size: 12px;
  }

  .location svg {
    width: 15px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.4;
  }

  .next-action {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid #eeeee9;
    color: var(--muted);
    font-size: 11px;
  }

  .next-action time {
    color: var(--ink);
    font-weight: 600;
    white-space: nowrap;
  }
</style>
