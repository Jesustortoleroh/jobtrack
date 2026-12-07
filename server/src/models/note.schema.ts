import { type AnySchema } from 'ajv';
import { ObjectId } from 'mongodb';
import CustomError from '../errors/CustomError.ts';
import { ajv, bodySchema, parseJson } from './validation.ts';

const noteTypes = ['general', 'contact', 'status_change'] as const;
type NoteType = (typeof noteTypes)[number];

type NoteRequestBody = {
  body?: string;
  noteType?: NoteType;
  contactId?: string | null;
};

export type NoteWriteData = {
  body?: string;
  noteType?: NoteType;
  contactId?: ObjectId | null;
};

export type CreateNoteData = NoteWriteData & {
  body: string;
  noteType: NoteType;
};

const properties: Record<string, AnySchema> = {
  body: { type: 'string', minLength: 1, maxLength: 5000 },
  noteType: { type: 'string', enum: noteTypes },
  contactId: { anyOf: [{ type: 'string' }, { type: 'null' }] },
};

const createValidator = ajv.compile<NoteRequestBody>(bodySchema(properties, ['body']));
const updateValidator = ajv.compile<NoteRequestBody>(bodySchema(properties));

function invalidNote(message: string): CustomError<'ERR_VALID'> {
  return new CustomError({ message, statusCode: 400, code: 'ERR_VALID' });
}

function normalizeNote(body: NoteRequestBody, partial: boolean): NoteWriteData {
  const data: NoteWriteData = {};

  if ('body' in body) {
    const text = body.body?.trim();
    if (!text) throw invalidNote('body is required');
    data.body = text;
  } else if (!partial) {
    throw invalidNote('body is required');
  }

  if ('noteType' in body) data.noteType = body.noteType;
  else if (!partial) data.noteType = 'general';

  if ('contactId' in body) {
    if (body.contactId === null) {
      data.contactId = null;
    } else if (typeof body.contactId === 'string' && ObjectId.isValid(body.contactId)) {
      data.contactId = new ObjectId(body.contactId);
    } else {
      throw invalidNote('contactId must be a valid ID or null');
    }
  }

  return data;
}

export function validateCreateNoteBody(body: unknown): CreateNoteData {
  const data = normalizeNote(parseJson(createValidator, body, 'note'), false);
  if (!data.body) throw invalidNote('body is required');
  return { ...data, body: data.body, noteType: data.noteType ?? 'general' };
}

export function validateUpdateNoteBody(body: unknown): NoteWriteData {
  return normalizeNote(parseJson(updateValidator, body, 'note'), true);
}
