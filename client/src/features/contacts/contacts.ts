import { apiBaseUrl, readApiError } from '../applications/applications';

export type Contact = {
  _id: string;
  name: string;
  company?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedInUrl?: string | null;
  lastContactedAt?: string | null;
  applicationIds?: string[];
};

/** Local calendar date as YYYY-MM-DD, the format a date input uses. */
export function toDateInputValue(value?: string | Date | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Turns a date input value back into a timestamp. Today uses the current time. */
export function fromDateInputValue(value: string): string | null {
  if (!value) return null;
  if (value === toDateInputValue(new Date())) return new Date().toISOString();
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12).toISOString();
}

/** "Contacted today", "Contacted 3 days ago", or "Not contacted yet". */
export function lastContactedLabel(value?: string | null): string {
  if (!value) return 'Not contacted yet';
  const contacted = new Date(value);
  if (Number.isNaN(contacted.getTime())) return 'Not contacted yet';

  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(contacted)) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'Contacted today';
  if (days === 1) return 'Contacted yesterday';
  if (days < 30) return `Contacted ${days} days ago`;
  return `Contacted ${contacted.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

async function readContactResponse(response: Response, fallback: string): Promise<Contact> {
  if (!response.ok) {
    throw new Error(await readApiError(response, fallback));
  }

  const result = (await response.json()) as { data: Contact };
  return result.data;
}

export async function fetchContacts(): Promise<Contact[]> {
  const response = await fetch(`${apiBaseUrl}/contacts`, { credentials: 'include' });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not load contacts.'));
  }

  const result = (await response.json()) as { data: Contact[] };
  if (!Array.isArray(result.data)) {
    throw new Error('Contacts response did not contain a contact list.');
  }
  return result.data;
}

export async function linkContactToApplication(
  applicationId: string,
  contactId: string,
): Promise<Contact> {
  const response = await fetch(
    `${apiBaseUrl}/applications/${encodeURIComponent(applicationId)}/contacts/${encodeURIComponent(contactId)}`,
    { method: 'PUT', credentials: 'include' },
  );
  return readContactResponse(response, 'We could not link this contact.');
}

export async function unlinkContactFromApplication(
  applicationId: string,
  contactId: string,
): Promise<Contact> {
  const response = await fetch(
    `${apiBaseUrl}/applications/${encodeURIComponent(applicationId)}/contacts/${encodeURIComponent(contactId)}`,
    { method: 'DELETE', credentials: 'include' },
  );
  return readContactResponse(response, 'We could not unlink this contact.');
}
