import { type AnySchema } from 'ajv';
import { ObjectId } from 'mongodb';
import CustomError from '../errors/CustomError.ts';
import { ajv, bodySchema, nullableString, parseJson } from './validation.ts';

type ContactRequestBody = {
  name?: string;
  company?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedInUrl?: string | null;
  notes?: string | null;
  lastContactedAt?: string | null;
  applicationIds?: string[];
};

export type ContactWriteData = {
  name?: string;
  company?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedInUrl?: string | null;
  notes?: string | null;
  lastContactedAt?: Date | null;
  applicationIds?: ObjectId[];
};

export type CreateContactData = ContactWriteData & {
  name: string;
  applicationIds: ObjectId[];
};

const properties: Record<string, AnySchema> = {
  name: { type: 'string', minLength: 1, maxLength: 150 },
  company: nullableString(150),
  jobTitle: nullableString(150),
  email: nullableString(254),
  phone: nullableString(50),
  linkedInUrl: nullableString(500),
  notes: nullableString(5000),
  lastContactedAt: nullableString(40),
  applicationIds: { type: 'array', items: { type: 'string' } },
};

const createValidator = ajv.compile<ContactRequestBody>(bodySchema(properties, ['name']));
const updateValidator = ajv.compile<ContactRequestBody>(bodySchema(properties));

function invalidContact(message: string): CustomError<'ERR_VALID'> {
  return new CustomError({ message, statusCode: 400, code: 'ERR_VALID' });
}

// Small allowance so a "contacted now" timestamp from a slightly fast clock isn't rejected.
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

function parseLastContactedAt(value: string | null | undefined): Date | null {
  if (value === null || value === undefined || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw invalidContact('lastContactedAt must be a valid date');
  if (date.getTime() > Date.now() + FUTURE_TOLERANCE_MS) {
    throw invalidContact('lastContactedAt cannot be in the future');
  }
  return date;
}

function normalizeContact(body: ContactRequestBody, partial: boolean): ContactWriteData {
  const data: ContactWriteData = {};

  if ('name' in body) {
    const name = body.name?.trim();
    if (!name) throw invalidContact('name is required');
    data.name = name;
  } else if (!partial) {
    throw invalidContact('name is required');
  }

  if ('company' in body) data.company = body.company === null ? null : body.company?.trim();
  if ('jobTitle' in body) data.jobTitle = body.jobTitle === null ? null : body.jobTitle?.trim();
  if ('email' in body) data.email = body.email === null ? null : body.email?.trim();
  if ('phone' in body) data.phone = body.phone === null ? null : body.phone?.trim();
  if ('linkedInUrl' in body)
    data.linkedInUrl = body.linkedInUrl === null ? null : body.linkedInUrl?.trim();
  if ('notes' in body) data.notes = body.notes === null ? null : body.notes?.trim();
  if ('lastContactedAt' in body) data.lastContactedAt = parseLastContactedAt(body.lastContactedAt);

  if ('applicationIds' in body) {
    const ids: ObjectId[] = [];
    for (const id of body.applicationIds ?? []) {
      if (!ObjectId.isValid(id)) throw invalidContact('applicationIds contains an invalid ID');
      ids.push(new ObjectId(id));
    }
    data.applicationIds = ids;
  } else if (!partial) {
    data.applicationIds = [];
  }

  return data;
}

export function validateCreateContactBody(body: unknown): CreateContactData {
  const validated = parseJson(createValidator, body, 'contact');
  const data = normalizeContact(validated, false);
  if (!data.name) throw invalidContact('name is required');
  return { ...data, name: data.name, applicationIds: data.applicationIds ?? [] };
}

export function validateUpdateContactBody(body: unknown): ContactWriteData {
  return normalizeContact(parseJson(updateValidator, body, 'contact'), true);
}

export function validateContactSearch(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw invalidContact('search must be a string');
  }
  return value;
}
