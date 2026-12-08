import { apiBaseUrl, readApiError } from '../applications/applications';

export type EventType = 'phone_screen' | 'interview' | 'assessment' | 'follow_up' | 'other';

export type JobEvent = {
  _id: string;
  applicationId: string;
  type: EventType;
  title: string;
  startsAt: string;
  endsAt?: string | null;
  location?: string | null;
  meetingUrl?: string | null;
  participants?: string[];
  notes?: string | null;
  outcome?: string | null;
};

export type EventPayload = {
  type: EventType;
  title: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  meetingUrl: string | null;
  participants: string[];
  notes: string | null;
  outcome: string | null;
};

export type EventSubmission = {
  applicationId: string;
  payload: EventPayload;
};

export async function fetchEvents(): Promise<JobEvent[]> {
  const response = await fetch(`${apiBaseUrl}/events`, { credentials: 'include' });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not load events.'));
  }

  const result = (await response.json()) as { data: JobEvent[] };
  if (!Array.isArray(result.data)) {
    throw new Error('Events response did not contain an event list.');
  }
  return result.data;
}

export async function saveEvent(
  applicationId: string,
  payload: EventPayload,
  eventId?: string,
): Promise<JobEvent> {
  const url = eventId
    ? `${apiBaseUrl}/events/${encodeURIComponent(eventId)}`
    : `${apiBaseUrl}/applications/${encodeURIComponent(applicationId)}/events`;

  const response = await fetch(url, {
    method: eventId ? 'PATCH' : 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not save this event.'));
  }

  const result = (await response.json()) as { data: JobEvent };
  return result.data;
}

export async function deleteEvent(eventId: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not delete this event.'));
  }
}
