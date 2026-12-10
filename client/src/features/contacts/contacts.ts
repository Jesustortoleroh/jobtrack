import { apiBaseUrl, readApiError } from '../applications/applications';

export type Contact = {
  _id: string;
  name: string;
  company?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedInUrl?: string | null;
  applicationIds?: string[];
};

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
