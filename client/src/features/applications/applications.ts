export type ApplicationStatus = 'wishlist' | 'applied' | 'interviewing' | 'offer' | 'closed';
export type ApplicationPriority = 'low' | 'medium' | 'high';
export type WorkArrangement = 'onsite' | 'hybrid' | 'remote';

export type Application = {
  _id: string;
  company: string;
  jobTitle: string;
  status: ApplicationStatus;
  priority?: ApplicationPriority;
  resumeId?: string | null;
  postingUrl?: string | null;
  location?: string | null;
  workArrangement?: WorkArrangement | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  description?: string | null;
  dateApplied?: string | null;
  nextAction?: string | null;
  nextActionAt?: string | null;
  tags?: string[];
  closedReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type Resume = {
  _id: string;
  name: string;
  version: string;
};

export const statusOptions: { value: ApplicationStatus; label: string }[] = [
  { value: 'wishlist', label: 'Wishlist' },
  { value: 'applied', label: 'Applied' },
  { value: 'interviewing', label: 'Interviewing' },
  { value: 'offer', label: 'Offer' },
  { value: 'closed', label: 'Closed' },
];

export const priorityOptions: { value: ApplicationPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export const workArrangementOptions: { value: '' | WorkArrangement; label: string }[] = [
  { value: '', label: 'Not specified' },
  { value: 'onsite', label: 'On-site' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'remote', label: 'Remote' },
];

export const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:3000/api').replace(
  /\/$/,
  '',
);

/** Every form field is a plain string so it can bind directly to an input or select. */
export type ApplicationFormValues = {
  company: string;
  jobTitle: string;
  status: string;
  priority: string;
  location: string;
  workArrangement: string;
  postingUrl: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  dateApplied: string;
  nextAction: string;
  nextActionAt: string;
  resumeId: string;
  tags: string;
  description: string;
  closedReason: string;
};

/** The JSON body the API accepts. Only fields the server allows are included. */
export type ApplicationPayload = {
  company: string;
  jobTitle: string;
  status: ApplicationStatus;
  priority: ApplicationPriority;
  location: string | null;
  workArrangement: WorkArrangement | null;
  postingUrl: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  dateApplied: string | null;
  nextAction: string | null;
  nextActionAt: string | null;
  resumeId: string | null;
  tags: string[];
  description: string | null;
  closedReason: string | null;
};

export type ApplicationFormErrors = Partial<Record<keyof ApplicationFormValues, string>>;

/** Turns an ISO date from the API into the YYYY-MM-DD value a date input expects. */
function toDateInputValue(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

/**
 * Saves a date input value at noon UTC so it shows as the same calendar day in
 * every US and European time zone when it is formatted locally.
 */
function fromDateInputValue(value: string): string | null {
  return value ? `${value}T12:00:00.000Z` : null;
}

function parseMoney(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, '');
  return cleaned ? Number(cleaned) : null;
}

function parseTags(value: string): string[] {
  return [...new Set(value.split(',').map((tag) => tag.trim()).filter(Boolean))];
}

export function toFormValues(application?: Partial<Application> | null): ApplicationFormValues {
  return {
    company: application?.company ?? '',
    jobTitle: application?.jobTitle ?? '',
    status: application?.status ?? 'wishlist',
    priority: application?.priority ?? 'medium',
    location: application?.location ?? '',
    workArrangement: application?.workArrangement ?? '',
    postingUrl: application?.postingUrl ?? '',
    salaryMin: application?.salaryMin?.toString() ?? '',
    salaryMax: application?.salaryMax?.toString() ?? '',
    salaryCurrency: application?.salaryCurrency ?? 'USD',
    dateApplied: toDateInputValue(application?.dateApplied),
    nextAction: application?.nextAction ?? '',
    nextActionAt: toDateInputValue(application?.nextActionAt),
    resumeId: application?.resumeId ?? '',
    tags: application?.tags?.join(', ') ?? '',
    description: application?.description ?? '',
    closedReason: application?.closedReason ?? '',
  };
}

export function validateApplicationForm(values: ApplicationFormValues): ApplicationFormErrors {
  const errors: ApplicationFormErrors = {};

  if (!values.company.trim()) errors.company = 'Company is required.';
  else if (values.company.trim().length > 150) errors.company = 'Use 150 characters or fewer.';

  if (!values.jobTitle.trim()) errors.jobTitle = 'Job title is required.';
  else if (values.jobTitle.trim().length > 150) errors.jobTitle = 'Use 150 characters or fewer.';

  if (values.postingUrl.trim()) {
    try {
      const url = new URL(values.postingUrl.trim());
      if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error();
    } catch {
      errors.postingUrl = 'Enter a full link starting with http:// or https://.';
    }
  }

  const salaryMin = parseMoney(values.salaryMin);
  const salaryMax = parseMoney(values.salaryMax);
  if (salaryMin !== null && (!Number.isFinite(salaryMin) || salaryMin < 0)) {
    errors.salaryMin = 'Enter a positive number, like 75000.';
  }
  if (salaryMax !== null && (!Number.isFinite(salaryMax) || salaryMax < 0)) {
    errors.salaryMax = 'Enter a positive number, like 90000.';
  }
  if (
    !errors.salaryMin &&
    !errors.salaryMax &&
    salaryMin !== null &&
    salaryMax !== null &&
    salaryMin > salaryMax
  ) {
    errors.salaryMax = 'Maximum must be at least the minimum.';
  }

  if (values.nextActionAt && !values.nextAction.trim()) {
    errors.nextAction = 'Describe the next action for this date.';
  }

  if (parseTags(values.tags).some((tag) => tag.length > 50)) {
    errors.tags = 'Each tag must be 50 characters or fewer.';
  }

  return errors;
}

export function toApplicationPayload(values: ApplicationFormValues): ApplicationPayload {
  const text = (value: string) => value.trim() || null;

  return {
    company: values.company.trim(),
    jobTitle: values.jobTitle.trim(),
    status: values.status as ApplicationStatus,
    priority: values.priority as ApplicationPriority,
    location: text(values.location),
    workArrangement: (values.workArrangement || null) as WorkArrangement | null,
    postingUrl: text(values.postingUrl),
    salaryMin: parseMoney(values.salaryMin),
    salaryMax: parseMoney(values.salaryMax),
    salaryCurrency: values.salaryCurrency.trim().toUpperCase() || 'USD',
    dateApplied: fromDateInputValue(values.dateApplied),
    nextAction: text(values.nextAction),
    nextActionAt: fromDateInputValue(values.nextActionAt),
    resumeId: values.resumeId || null,
    tags: parseTags(values.tags),
    description: text(values.description),
    closedReason: values.status === 'closed' ? text(values.closedReason) : null,
  };
}

/** Reads the `{ error: { message } }` body the API sends, with a fallback. */
export async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body.error?.message || fallback;
  } catch {
    return fallback;
  }
}

export async function saveApplication(
  payload: ApplicationPayload,
  applicationId?: string,
): Promise<Application> {
  const url = applicationId
    ? `${apiBaseUrl}/applications/${encodeURIComponent(applicationId)}`
    : `${apiBaseUrl}/applications`;

  const response = await fetch(url, {
    method: applicationId ? 'PATCH' : 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not save this application.'));
  }

  const result = (await response.json()) as { data: Application };
  return result.data;
}

/** Deletes an application. The server also removes its interviews and notes. */
export async function deleteApplication(applicationId: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/applications/${encodeURIComponent(applicationId)}`, {
    method: 'DELETE',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not delete this application.'));
  }
}

export async function fetchApplications(): Promise<Application[]> {
  const applications: Application[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await fetch(`${apiBaseUrl}/applications?page=${page}&limit=100`, {
      credentials: 'include',
    });
    if (!response.ok) {
      throw new Error(await readApiError(response, 'We could not load applications.'));
    }

    const result = (await response.json()) as {
      data: Application[];
      pagination?: { pages: number };
    };
    if (!Array.isArray(result.data)) {
      throw new Error('Applications response did not contain an application list.');
    }

    applications.push(...result.data);
    totalPages = result.pagination?.pages ?? page;
    page += 1;
  } while (page <= totalPages);

  return applications;
}
