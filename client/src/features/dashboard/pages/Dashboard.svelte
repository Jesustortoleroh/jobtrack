<script lang="ts">
  import { onMount } from "svelte";
  import { push } from "svelte-spa-router";
  import HeaderNav from "../../../lib/components/navigation/HeaderNav.svelte";
  import { authClient } from "../../../lib/auth-client";
  import { toast } from "../../../lib/toast";

  function navigate(path: string) {
    const destination =
      path === "/signin"
        ? "/login"
        : path === "/signup"
          ? "/register"
          : path;
    void push(destination);
  }

  let {
    onNavigate = navigate,
  }: {
    onNavigate?: (path: string) => void;
  } = $props();
  type Application = {
    _id: string;
    company: string;
    jobTitle: string;
    nextAction?: string | null;
    nextActionAt?: string | null;
  };
  type Event = {
    _id: string;
    title: string;
    type?: string;
    startsAt: string;
    applicationId?: string;
  };
  type Activity = {
    type: "note" | "event";
    createdAt: string;
    application?: Application | null;
    data: { body?: string; title?: string };
  };
  type Summary = {
    activeCount: number;
    countsByStatus: Record<string, number>;
    upcomingEvents: Event[];
    overdueActions: Application[];
    recentActivity: Activity[];
  };

  let isCheckingSession = $state(true);
  let isLoading = $state(true);
  let hasLoadError = $state(false);
  let summary = $state<Summary | null>(null);
  let contactCount = $state(0);
  const labels: Record<string, string> = {
    wishlist: "Saved",
    applied: "Applied",
    interviewing: "Interviewing",
    offer: "Offers",
    closed: "Closed",
  };
  const baseUrl = () =>
    (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3000/api").replace(
      /\/$/,
      "",
    );
  const date = (value?: string | null, time = false) => {
    if (!value) return "No date set";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? "No date set"
      : new Intl.DateTimeFormat(
          undefined,
          time
            ? {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              }
            : { month: "short", day: "numeric" },
        ).format(parsed);
  };
  const relative = (value: string) => {
    const days = Math.round(
      (new Date(value).getTime() - Date.now()) / 86_400_000,
    );
    return days === 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : days === -1
          ? "Yesterday"
          : date(value);
  };
  async function loadSummary() {
    isLoading = true;
    hasLoadError = false;
    try {
      const response = await fetch(`${baseUrl()}/dashboard/summary`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("dashboard request failed");
      summary = ((await response.json()) as { data: Summary }).data;
      const contactsResponse = await fetch(`${baseUrl()}/contacts`, {
        credentials: "include",
      });
      if (!contactsResponse.ok) throw new Error("contacts request failed");
      contactCount = ((await contactsResponse.json()) as { data: unknown[] }).data.length;
    } catch {
      hasLoadError = true;
      toast.error("We could not load your dashboard. Please try again.");
    } finally {
      isLoading = false;
    }
  }
  onMount(async () => {
    try {
      const { data: session } = await authClient.getSession();
      if (!session) {
        onNavigate("/signin");
        return;
      }
      isCheckingSession = false;
      await loadSummary();
    } catch {
      onNavigate("/signin");
    }
  });
</script>

{#if isCheckingSession}
  <main class="loading-state" aria-live="polite">Loading your workspace…</main>
{:else}
  <HeaderNav {onNavigate} />
  <main class="dashboard-page">
    <section class="intro" aria-labelledby="dashboard-title">
      <div>
        <p class="eyebrow"><span></span> My workspace</p>
        <h1 id="dashboard-title">A clear path<br /><em>forward.</em></h1>
        <p class="lede">
          The few things worth your attention, gathered in one place.
        </p>
      </div>
      <div class="intro-actions">
        <button
          class="primary-button"
          type="button"
          onclick={() => onNavigate("/applications?add=true")}
        >
          + Add application
        </button>
        <button
          class="secondary-button"
          type="button"
          onclick={() => onNavigate("/applications")}
        >
          View applications <span aria-hidden="true">↗</span>
        </button>
      </div>
    </section>
    {#if isLoading}
      <div class="loading-panel" aria-live="polite">
        Gathering your latest activity…
      </div>
    {:else if summary}
      <section class="summary-grid" aria-label="Application totals">
        <article class="summary-card featured">
          <span>Active applications</span><strong>{summary.activeCount}</strong>
          <p>Everything still in motion</p>
        </article>
        <article class="summary-card">
          <span>Interviewing</span><strong>
            {summary.countsByStatus.interviewing ?? 0}
          </strong>
          <p>Conversations underway</p>
        </article>
        <article class="summary-card">
          <span>Actions overdue</span><strong
            class:warning={summary.overdueActions.length > 0}
          >
            {summary.overdueActions.length}
          </strong>
          <p>
            {summary.overdueActions.length
              ? "Worth a look today"
              : "You are all caught up"}
          </p>
        </article>
        <article class="summary-card">
          <span>Offers</span><strong>
            {summary.countsByStatus.offer ?? 0}
          </strong>
          <p>Good news in progress</p>
        </article>
      </section>
      <section class="dashboard-grid" aria-label="Dashboard details">
        <article class="panel">
          <a class="contact-panel-link" href="/contacts" onclick={(event) => { event.preventDefault(); onNavigate("/contacts"); }}>
            <div class="panel-heading">
              <div>
                <p class="eyebrow"><span></span> Your network</p>
                <h2>Contacts</h2>
              </div>
              <span class="link-button">View contacts ↗</span>
            </div>
            <div class="contact-summary">
              <strong>{contactCount}</strong>
              <div><b>{contactCount === 1 ? "contact" : "contacts"}</b><p>Keep recruiters and connections close to each application.</p></div>
            </div>
          </a>
        </article>
        <article class="panel">
          <div class="panel-heading">
            <div>
              <p class="eyebrow"><span></span> Calendar</p>
              <h2>Coming up</h2>
            </div>
            <button
              class="link-button"
              type="button"
              onclick={() => onNavigate("/calendar")}
            >
              View calendar ↗
            </button>
          </div>
          {#if summary.upcomingEvents.length}<div class="rows">
              {#each summary.upcomingEvents.slice(0, 5) as event}<button
                  class="row event-row"
                  type="button"
                  onclick={() =>
                    onNavigate(`/applications/${event.applicationId ?? ""}`)}
                >
                  <span class="date-block">
                    <strong>{new Date(event.startsAt).getDate()}</strong><small>
                      {new Intl.DateTimeFormat(undefined, {
                        month: "short",
                      }).format(new Date(event.startsAt))}
                    </small>
                  </span><span>
                    <strong>{event.title}</strong><small>
                      {event.type?.replace("_", " ") ?? "Event"} · {relative(
                        event.startsAt,
                      )}
                    </small>
                  </span><i>↗</i>
                </button>{/each}
            </div>{:else}<div class="empty">
              <strong>A little breathing room.</strong>
              <p>No upcoming events yet.</p>
            </div>{/if}
        </article>
        <article class="panel">
          <div class="panel-heading">
            <div>
              <p class="eyebrow"><span></span> Needs attention</p>
              <h2>Overdue actions</h2>
            </div>
          </div>
          {#if summary.overdueActions.length}<div class="rows">
              {#each summary.overdueActions.slice(0, 5) as application}<button
                  class="row"
                  type="button"
                  onclick={() => onNavigate(`/applications/${application._id}`)}
                >
                  <span class="dot"></span><span>
                    <strong>
                      {application.nextAction || "Follow up"}
                    </strong><small>
                      {application.company} · {date(application.nextActionAt)}
                    </small>
                  </span><i>↗</i>
                </button>{/each}
            </div>{:else}<div class="empty">
              <strong>Nothing overdue.</strong>
              <p>Nice work staying on top of things.</p>
            </div>{/if}
        </article>
        <article class="panel">
          <div class="panel-heading">
            <div>
              <p class="eyebrow"><span></span> Your search</p>
              <h2>Application totals</h2>
            </div>
            <button
              class="link-button"
              type="button"
              onclick={() => onNavigate("/applications")}
            >
              See applications ↗
            </button>
          </div>
          <div class="pipeline">
            {#each ["wishlist", "applied", "interviewing", "offer", "closed"] as status}<div>
                <span>{labels[status]}</span><b>
                  <i
                    style={`width: ${summary.countsByStatus[status] ? Math.max(8, (summary.countsByStatus[status] / Math.max(1, summary.activeCount + (summary.countsByStatus.closed ?? 0))) * 100) : 0}%`}
                  ></i>
                </b><strong>{summary.countsByStatus[status] ?? 0}</strong>
              </div>{/each}
          </div>
        </article>
        <article class="panel">
          <div class="panel-heading">
            <div>
              <p class="eyebrow"><span></span> Latest updates</p>
              <h2>Recent activity</h2>
            </div>
          </div>
          {#if summary.recentActivity.length}<div class="rows">
              {#each summary.recentActivity.slice(0, 5) as activity}<div
                  class="activity row"
                >
                  <span class="activity-icon">
                    {activity.type === "note" ? "✎" : "◷"}
                  </span><span>
                    <strong>
                      {activity.type === "note"
                        ? "Note added"
                        : activity.data.title || "Event updated"}
                    </strong><small>
                      {activity.application?.company ?? "Application"} · {date(
                        activity.createdAt,
                      )}
                    </small>
                  </span>
                </div>{/each}
            </div>{:else}<div class="empty">
              <strong>Your story starts here.</strong>
              <p>Add an application to see activity.</p>
            </div>{/if}
        </article>
      </section>
    {:else if hasLoadError}
      <div class="retry-panel"><button type="button" onclick={loadSummary}>Try again</button></div>
    {/if}
  </main>
{/if}

<style>
  .loading-state {
    min-height: 100vh;
    display: grid;
    place-items: center;
    color: var(--muted);
    font-size: 13px;
  }
  .dashboard-page {
    width: min(1180px, calc(100% - 80px));
    margin: auto;
    padding: 76px 0 110px;
  }
  .intro {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 32px;
    margin-bottom: 54px;
  }
  h1 {
    font-size: clamp(58px, 7vw, 92px);
  }
  .lede {
    margin: 24px 0 0;
    color: var(--muted);
    font-size: 15px;
  }
  .primary-button {
    border: 0;
    border-radius: 3px;
    cursor: pointer;
    padding: 15px 19px;
    background: var(--accent);
    color: #fff;
    font-size: 13px;
    font-weight: 700;
  }
  .primary-button:hover {
    background: var(--accent-dark);
  }
  .intro-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .secondary-button {
    border: 1px solid var(--line);
    border-radius: 3px;
    cursor: pointer;
    padding: 14px 18px;
    background: transparent;
    color: var(--ink);
    font-size: 13px;
    font-weight: 700;
  }
  .secondary-button:hover {
    border-color: var(--ink);
  }
  .summary-grid {
    display: grid;
    grid-template-columns: 1.35fr repeat(3, 1fr);
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
  }
  .summary-card {
    min-height: 154px;
    padding: 25px;
    border-right: 1px solid var(--line);
  }
  .summary-card:last-child {
    border-right: 0;
  }
  .summary-card > span {
    display: block;
    margin-bottom: 22px;
    color: #81857e;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1.2px;
  }
  .summary-card strong {
    display: block;
    font: 600 43px "Manrope";
    letter-spacing: -2px;
  }
  .summary-card p {
    margin: 7px 0 0;
    color: var(--muted);
    font-size: 11px;
  }
  .summary-card.featured {
    background: var(--green);
    color: #fff;
  }
  .featured > span,
  .featured p {
    color: #bdc8c0;
  }
  .warning {
    color: var(--accent);
  }
  .dashboard-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
    margin-top: 60px;
  }
  .panel {
    min-width: 0;
    padding: 28px;
    border: 1px solid var(--line);
    background: #fbfbf8;
  }
  .panel-heading {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 15px;
    margin-bottom: 27px;
  }
  .panel h2 {
    font: 600 24px "Manrope";
    letter-spacing: -1px;
  }
  .panel .eyebrow {
    margin-bottom: 12px;
    font-size: 9px;
    letter-spacing: 1.5px;
  }
  .link-button {
    padding: 2px 0;
    border: 0;
    border-bottom: 1px solid var(--ink);
    background: none;
    cursor: pointer;
    font-size: 11px;
    white-space: nowrap;
  }
  .link-button:hover {
    color: var(--accent);
  }
  .rows {
    border-top: 1px solid var(--line);
  }
  .row {
    width: 100%;
    padding: 14px 0;
    display: flex;
    align-items: center;
    gap: 13px;
    border: 0;
    border-bottom: 1px solid var(--line);
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .row:hover strong {
    color: var(--accent-dark);
  }
  .row > span:nth-child(2) {
    min-width: 0;
    flex: 1;
  }
  .row strong,
  .row small {
    display: block;
  }
  .row strong {
    font-size: 13px;
  }
  .row small {
    margin-top: 4px;
    color: var(--muted);
    font-size: 11px;
  }
  .row i {
    color: var(--accent);
    font-style: normal;
  }
  .date-block {
    width: 42px;
    height: 42px;
    display: grid;
    place-content: center;
    flex: 0 0 auto;
    background: #f0e5df;
    color: var(--accent-dark);
    text-align: center;
  }
  .date-block strong {
    font: 600 17px "Manrope";
    line-height: 1;
  }
  .date-block small {
    font-size: 8px;
    text-transform: uppercase;
  }
  .dot {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: var(--accent);
  }
  .pipeline {
    display: grid;
    gap: 19px;
  }
  .pipeline > div {
    display: grid;
    grid-template-columns: 88px 1fr 25px;
    align-items: center;
    gap: 12px;
    color: var(--muted);
    font-size: 11px;
  }
  .pipeline > div > strong {
    text-align: right;
    color: var(--ink);
    font-size: 12px;
  }
  .pipeline b {
    height: 6px;
    overflow: hidden;
    border-radius: 10px;
    background: #e7e7e0;
  }
  .pipeline i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
  }
  .pipeline > div:nth-child(2) i {
    background: #d5a04a;
  }
  .pipeline > div:nth-child(3) i {
    background: #568a74;
  }
  .pipeline > div:nth-child(4) i {
    background: #6d79bb;
  }
  .pipeline > div:nth-child(5) i {
    background: #969b94;
  }
  .activity {
    cursor: default;
  }
  .contact-summary { min-height: 83px; display: flex; align-items: center; gap: 18px; padding-top: 5px; }
  .contact-panel-link { display: block; color: inherit; text-decoration: none; }
  .contact-panel-link:hover h2, .contact-panel-link:hover .link-button { color: var(--accent); }
  .contact-summary > strong { color: var(--accent); font: 600 52px "Manrope"; letter-spacing: -3px; }
  .contact-summary b { display: block; font-size: 13px; }
  .contact-summary p { max-width: 220px; margin: 5px 0 0; color: var(--muted); font-size: 11px; line-height: 1.5; }
  .activity-icon {
    width: 31px;
    height: 31px;
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    border-radius: 50%;
    background: #e8eee8;
    color: #4f785e;
    text-align: center;
  }
  .empty {
    padding: 16px 0 6px;
    color: var(--muted);
  }
  .empty strong {
    color: var(--ink);
    font-size: 13px;
  }
  .empty p {
    margin: 5px 0 0;
    font-size: 11px;
  }
  .retry-panel { margin-top: 25px; text-align: center; }
  .retry-panel button {
    border: 0;
    border-bottom: 1px solid currentColor;
    background: none;
    cursor: pointer;
    color: var(--ink);
    font-size: 12px;
    font-weight: 700;
  }
  .loading-panel {
    padding: 60px;
    border: 1px solid var(--line);
    color: var(--muted);
    text-align: center;
    font-size: 13px;
  }
  @media (max-width: 850px) {
    .summary-grid {
      grid-template-columns: repeat(2, 1fr);
    }
    .summary-card:nth-child(2) {
      border-right: 0;
    }
    .summary-card:nth-child(-n + 2) {
      border-bottom: 1px solid var(--line);
    }
    .dashboard-grid {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 600px) {
    .dashboard-page {
      width: min(100% - 36px, 1180px);
      padding: 58px 0 80px;
    }
    .intro {
      display: block;
      margin-bottom: 40px;
    }
    .intro-actions {
      width: 100%;
      flex-wrap: wrap;
      margin-top: 28px;
    }
    .summary-card {
      min-height: 135px;
      padding: 19px 15px;
    }
    .summary-card > span {
      margin-bottom: 17px;
      font-size: 9px;
    }
    .summary-card strong {
      font-size: 34px;
    }
    .panel {
      padding: 21px 18px;
    }
    .panel-heading {
      display: block;
    }
    .link-button {
      margin-top: 16px;
    }
    .dashboard-page h1 {
      font-size: clamp(54px, 16vw, 78px);
    }
  }
</style>
