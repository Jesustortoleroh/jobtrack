import { type AnySchema } from 'ajv';
import { ajv, bodySchema, nullableString, parseJson } from './validation.ts';
import CustomError from '../errors/CustomError.ts';

type ResumeRequestBody = {
  name?: string;
  version?: string;
  fileUrl?: string | null;
  notes?: string | null;
};

export type ResumeWriteData = {
  name?: string;
  version?: string;
  fileUrl?: string | null;
  notes?: string | null;
};

export type CreateResumeData = ResumeWriteData & {
  name: string;
  version: string;
  fileUrl: string | null;
  notes: string | null;
};

const properties: Record<string, AnySchema> = {
  name: { type: 'string', minLength: 1, maxLength: 150 },
  version: { type: 'string', minLength: 1, maxLength: 100 },
  fileUrl: nullableString(500),
  notes: nullableString(5000),
};

const createValidator = ajv.compile<ResumeRequestBody>(
  bodySchema(properties, ['name', 'version'], false),
);
const updateValidator = ajv.compile<ResumeRequestBody>(bodySchema(properties, [], false));

function invalidResume(message: string): CustomError<'ERR_VALID'> {
  return new CustomError({ message, statusCode: 400, code: 'ERR_VALID' });
}

function prepareResumeBody(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const prepared: Record<string, unknown> = { ...value };
  for (const field of ['name', 'version', 'fileUrl', 'notes']) {
    const fieldValue = prepared[field];
    if (typeof fieldValue !== 'string') continue;
    const trimmed = fieldValue.trim();
    prepared[field] = trimmed || (field === 'name' || field === 'version' ? '' : null);
  }
  return prepared;
}

function normalizeResume(body: ResumeRequestBody, partial: boolean): ResumeWriteData {
  const data: ResumeWriteData = {};
  if ('name' in body) {
    if (!body.name) throw invalidResume('name is required');
    data.name = body.name;
  } else if (!partial) {
    throw invalidResume('name is required');
  }
  if ('version' in body) {
    if (!body.version) throw invalidResume('version is required');
    data.version = body.version;
  } else if (!partial) {
    throw invalidResume('version is required');
  }
  if ('fileUrl' in body)
    data.fileUrl = body.fileUrl === null ? null : (body.fileUrl?.trim() ?? null);
  else if (!partial) data.fileUrl = null;
  if ('notes' in body) data.notes = body.notes === null ? null : (body.notes?.trim() ?? null);
  else if (!partial) data.notes = null;
  return data;
}

export function validateCreateResumeBody(body: unknown): CreateResumeData {
  const normalized = normalizeResume(
    parseJson(createValidator, prepareResumeBody(body), 'resume'),
    false,
  );
  if (!normalized.name || !normalized.version) {
    throw invalidResume('name and version are required');
  }
  return {
    ...normalized,
    name: normalized.name,
    version: normalized.version,
    fileUrl: normalized.fileUrl ?? null,
    notes: normalized.notes ?? null,
  };
}

export function validateUpdateResumeBody(body: unknown): ResumeWriteData {
  return normalizeResume(parseJson(updateValidator, prepareResumeBody(body), 'resume'), true);
}
