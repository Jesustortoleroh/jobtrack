import { apiBaseUrl, readApiError } from '../applications/applications';

export type NoteType = 'general' | 'contact' | 'status_change';

export type Note = {
  _id: string;
  applicationId: string;
  body: string;
  noteType: NoteType;
  contactId?: string | null;
  createdAt: string;
  updatedAt?: string;
};

export type NotePayload = {
  body: string;
  noteType: NoteType;
  contactId?: string | null;
};

export type NoteUpdateData = Partial<NotePayload>;

export type CreateNoteInput = NotePayload & {
  applicationId: string;
};

async function readNotesResponse(response: Response, fallback: string): Promise<Note[]> {
  if (!response.ok) {
    throw new Error(await readApiError(response, fallback));
  }

  const result = (await response.json()) as { data: Note[] };
  if (!Array.isArray(result.data)) {
    throw new Error('Notes response did not contain a note list.');
  }
  return result.data;
}

export async function fetchNotes(applicationId: string): Promise<Note[]> {
  const response = await fetch(
    `${apiBaseUrl}/applications/${encodeURIComponent(applicationId)}/notes`,
    { credentials: 'include' },
  );
  return readNotesResponse(response, 'We could not load notes.');
}

export async function createNote(data: CreateNoteInput): Promise<Note> {
  const { applicationId, ...payload } = data;
  const response = await fetch(
    `${apiBaseUrl}/applications/${encodeURIComponent(applicationId)}/notes`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not create this note.'));
  }

  const result = (await response.json()) as { data: Note };
  return result.data;
}

export async function updateNote(id: string, data: NoteUpdateData): Promise<Note> {
  const response = await fetch(`${apiBaseUrl}/notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not update this note.'));
  }

  const result = (await response.json()) as { data: Note };
  return result.data;
}

export async function deleteNote(id: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'We could not delete this note.'));
  }
}
