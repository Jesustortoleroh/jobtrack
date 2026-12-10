import type { Application } from './applications';

export type SortOption =
  'newest' | 'dateApplied' | 'nextActionAt' | 'company' | 'role';
export type AppliedWithin = '' | '7' | '30' | '90' | 'not-applied';

export type ApplicationFilters = {
  search: string;
  status: string;
  location: string;
  workArrangement: string;
  resumeId: string;
  appliedWithin: AppliedWithin;
  sort: SortOption;
};

export const defaultFilters: ApplicationFilters = {
  search: '',
  status: '',
  location: '',
  workArrangement: '',
  resumeId: '',
  appliedWithin: '',
  sort: 'newest',
};

export const sortOptions: { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'dateApplied', label: 'Date applied' },
  { value: 'nextActionAt', label: 'Next action date' },
  { value: 'company', label: 'Company (A–Z)' },
  { value: 'role', label: 'Role (A–Z)' },
];

export const appliedWithinOptions: { value: AppliedWithin; label: string }[] = [
  { value: '', label: 'Any time' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'not-applied', label: 'Not applied yet' },
];

/** Picking "No resume" in the resume filter uses this value. */
export const noResumeValue = 'none';

const dayMs = 24 * 60 * 60 * 1000;

function time(value?: string | null): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** Locations are free text, so compare them without case or extra spaces. */
export function normalizeLocation(value?: string | null): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function capitals(value: string): number {
  return value.replace(/[^A-Z]/g, '').length;
}

/** The distinct locations in the user's applications, for the location filter. */
export function locationOptions(
  applications: Application[],
): { value: string; label: string }[] {
  const byKey = new Map<string, string>();
  for (const application of applications) {
    const key = normalizeLocation(application.location);
    if (!key) continue;
    const label = (application.location ?? '').trim().replace(/\s+/g, ' ');
    const current = byKey.get(key);
    // When the same place is typed differently, show the spelling with the most capitals.
    if (!current || capitals(label) > capitals(current)) byKey.set(key, label);
  }
  return [...byKey]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** How many filters (not counting search or sort) are set, for the "Clear" button. */
export function activeFilterCount(filters: ApplicationFilters): number {
  return [
    filters.status,
    filters.location,
    filters.workArrangement,
    filters.resumeId,
    filters.appliedWithin,
  ].filter(Boolean).length;
}

export function filterApplications(
  applications: Application[],
  filters: ApplicationFilters,
  now = Date.now(),
): Application[] {
  const search = filters.search.trim().toLowerCase();

  return applications.filter((application) => {
    if (
      search &&
      !application.company.toLowerCase().includes(search) &&
      !application.jobTitle.toLowerCase().includes(search)
    ) {
      return false;
    }
    if (filters.status && application.status !== filters.status) return false;
    if (
      filters.location &&
      normalizeLocation(application.location) !== filters.location
    ) {
      return false;
    }
    if (
      filters.workArrangement &&
      application.workArrangement !== filters.workArrangement
    ) {
      return false;
    }
    if (filters.resumeId) {
      const resumeId = application.resumeId ?? null;
      if (
        filters.resumeId === noResumeValue
          ? resumeId
          : resumeId !== filters.resumeId
      ) {
        return false;
      }
    }
    if (filters.appliedWithin) {
      const applied = time(application.dateApplied);
      if (filters.appliedWithin === 'not-applied') return applied === null;
      if (
        applied === null ||
        applied < now - Number(filters.appliedWithin) * dayMs
      )
        return false;
    }
    return true;
  });
}

/**
 * Compares two dates, always putting missing dates last.
 * `direction` 1 is earliest first, -1 is latest first.
 */
function compareDates(
  a?: string | null,
  b?: string | null,
  direction: 1 | -1 = 1,
): number {
  const timeA = time(a);
  const timeB = time(b);
  if (timeA === null && timeB === null) return 0;
  if (timeA === null) return 1;
  if (timeB === null) return -1;
  return (timeA - timeB) * direction;
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

export function sortApplications(
  applications: Application[],
  sort: SortOption,
): Application[] {
  const sorted = [...applications];
  // Each sort falls back to newest first so ties keep a stable, sensible order.
  const newest = (a: Application, b: Application) =>
    compareDates(a.createdAt, b.createdAt, -1);

  sorted.sort((a, b) => {
    switch (sort) {
      case 'dateApplied':
        return compareDates(a.dateApplied, b.dateApplied, -1) || newest(a, b);
      case 'nextActionAt':
        return compareDates(a.nextActionAt, b.nextActionAt, 1) || newest(a, b);
      case 'company':
        return (
          compareText(a.company, b.company) ||
          compareText(a.jobTitle, b.jobTitle)
        );
      case 'role':
        return (
          compareText(a.jobTitle, b.jobTitle) ||
          compareText(a.company, b.company)
        );
      default:
        return newest(a, b);
    }
  });

  return sorted;
}
