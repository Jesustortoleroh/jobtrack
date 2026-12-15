import { apiBaseUrl, readApiError } from '../applications/applications';

export type LibraryResume = {
  _id: string;
  name: string;
  version: string;
  /** Older resumes may only have a link instead of an uploaded file. */
  fileUrl?: string | null;
  /** Set when a file has been uploaded for this resume. */
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
  /** How many applications use this resume. Only the list endpoint includes it. */
  applicationCount?: number;
};

export type ResumeFormValues = {
  name: string;
  version: string;
  notes: string;
};

export const emptyResumeForm: ResumeFormValues = { name: '', version: '', notes: '' };

export const MAX_RESUME_FILE_BYTES = 5 * 1024 * 1024;

/** Used for the file picker's accept attribute. */
export const RESUME_FILE_ACCEPT =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const allowedFileTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export function toResumeFormValues(resume: LibraryResume): ResumeFormValues {
  return {
    name: resume.name,
    version: resume.version,
    notes: resume.notes ?? '',
  };
}

/** Returns an error message for each field that needs fixing. */
export function validateResumeForm(values: ResumeFormValues): Partial<Record<keyof ResumeFormValues, string>> {
  const errors: Partial<Record<keyof ResumeFormValues, string>> = {};
  if (!values.name.trim()) errors.name = 'Enter a resume name.';
  if (!values.version.trim()) errors.version = 'Enter a version, like v1 or "Frontend".';
  return errors;
}

/** Returns an error message if the chosen file can't be uploaded, otherwise an empty string. */
export function validateResumeFile(file: File): string {
  if (!allowedFileTypes.has(file.type)) return 'Choose a PDF or Word document (.pdf, .doc, .docx).';
  if (file.size > MAX_RESUME_FILE_BYTES) return 'That file is over 5 MB. Choose a smaller file.';
  return '';
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Address that opens a resume's uploaded file (the browser sends the sign-in cookie). */
export function resumeFileUrl(resumeId: string): string {
  return `${apiBaseUrl}/resumes/${encodeURIComponent(resumeId)}/file`;
}

/** Only allow http(s) links so a saved value can never run script when clicked. */
export function safeLink(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function toRequestBody(values: ResumeFormValues) {
  return {
    name: values.name.trim(),
    version: values.version.trim(),
    notes: values.notes.trim() || null,
  };
}

export async function fetchResumes(): Promise<LibraryResume[]> {
  const response = await fetch(`${apiBaseUrl}/resumes`, { credentials: 'include' });
  if (!response.ok) throw new Error(await readApiError(response, 'We could not load your resumes.'));

  const result = (await response.json()) as { data: LibraryResume[] };
  if (!Array.isArray(result.data)) throw new Error('Resumes response did not contain a resume list.');
  return result.data;
}

/** Creates a resume, or updates it when an id is given. */
export async function saveResume(values: ResumeFormValues, resumeId?: string): Promise<LibraryResume> {
  const response = await fetch(
    resumeId ? `${apiBaseUrl}/resumes/${encodeURIComponent(resumeId)}` : `${apiBaseUrl}/resumes`,
    {
      method: resumeId ? 'PATCH' : 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toRequestBody(values)),
    },
  );
  if (!response.ok) throw new Error(await readApiError(response, 'We could not save this resume.'));

  const result = (await response.json()) as { data: LibraryResume };
  return result.data;
}

export async function deleteResume(resumeId: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/resumes/${encodeURIComponent(resumeId)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await readApiError(response, 'We could not delete this resume.'));
}

/** Uploads a file for a resume, replacing the one it had. */
export async function uploadResumeFile(resumeId: string, file: File): Promise<LibraryResume> {
  const body = new FormData();
  body.append('file', file);
  const response = await fetch(resumeFileUrl(resumeId), { method: 'PUT', credentials: 'include', body });
  if (!response.ok) throw new Error(await readApiError(response, 'We could not upload this file.'));

  const result = (await response.json()) as { data: LibraryResume };
  return result.data;
}

export async function removeResumeFile(resumeId: string): Promise<void> {
  const response = await fetch(resumeFileUrl(resumeId), { method: 'DELETE', credentials: 'include' });
  if (!response.ok) throw new Error(await readApiError(response, 'We could not remove this file.'));
}
