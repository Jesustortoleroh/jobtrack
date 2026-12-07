import { type AnySchema } from 'ajv';
import { ObjectId } from 'mongodb';
import CustomError from '../errors/CustomError.ts';
import { ajv, bodySchema, nullableString, parseJson } from './validation.ts';

const eventTypes = ['phone_screen', 'interview', 'assessment', 'follow_up', 'other'] as const;
type EventType = (typeof eventTypes)[number];

type EventRequestBody = {
  type?: EventType;
  title?: string;
  startsAt?: string;
  endsAt?: string | null;
  location?: string | null;
  meetingUrl?: string | null;
  participants?: string[];
  notes?: string | null;
  outcome?: string | null;
};

export type EventWriteData = {
  type?: EventType;
  title?: string;
  startsAt?: Date;
  endsAt?: Date | null;
  location?: string | null;
  meetingUrl?: string | null;
  participants?: string[];
  notes?: string | null;
  outcome?: string | null;
};

export type CreateEventData = EventWriteData & {
  type: EventType;
  title: string;
  startsAt: Date;
  participants: string[];
};

export type EventListFilters = {
  type?: EventType;
  applicationId?: ObjectId;
  startsAt?: { $gte?: Date; $lte?: Date };
};

export type EventListQuery = {
  type?: unknown;
  applicationId?: unknown;
  from?: unknown;
  to?: unknown;
};

const properties: Record<string, AnySchema> = {
  type: { type: 'string', enum: eventTypes },
  title: { type: 'string', minLength: 1, maxLength: 150 },
  startsAt: { type: 'string' },
  endsAt: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  location: nullableString(200),
  meetingUrl: nullableString(500),
  participants: { type: 'array', items: { type: 'string' } },
  notes: nullableString(5000),
  outcome: nullableString(500),
};

const createValidator = ajv.compile<EventRequestBody>(
  bodySchema(properties, ['type', 'title', 'startsAt']),
);
const updateValidator = ajv.compile<EventRequestBody>(bodySchema(properties));

function invalidEvent(message: string): CustomError<'ERR_VALID'> {
  return new CustomError({ message, statusCode: 400, code: 'ERR_VALID' });
}

function parseDate(value: string | null | undefined, field: string): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw invalidEvent(`${field} must be a valid date`);
  return date;
}

function normalizeEvent(body: EventRequestBody, partial: boolean): EventWriteData {
  const data: EventWriteData = {};
  if ('type' in body) data.type = body.type;
  else if (!partial) throw invalidEvent('type is required');

  if ('title' in body) {
    const title = body.title?.trim();
    if (!title) throw invalidEvent('title is required');
    data.title = title;
  } else if (!partial) {
    throw invalidEvent('title is required');
  }

  if ('startsAt' in body) {
    const startsAt = parseDate(body.startsAt, 'startsAt');
    if (!(startsAt instanceof Date)) throw invalidEvent('startsAt is required');
    data.startsAt = startsAt;
  } else if (!partial) {
    throw invalidEvent('startsAt is required');
  }

  if ('endsAt' in body) data.endsAt = parseDate(body.endsAt, 'endsAt');
  if ('location' in body) data.location = body.location === null ? null : body.location?.trim();
  if ('meetingUrl' in body)
    data.meetingUrl = body.meetingUrl === null ? null : body.meetingUrl?.trim();
  if ('notes' in body) data.notes = body.notes === null ? null : body.notes?.trim();
  if ('outcome' in body) data.outcome = body.outcome === null ? null : body.outcome?.trim();
  if ('participants' in body) {
    data.participants = (body.participants ?? []).map((item) => item.trim()).filter(Boolean);
  } else if (!partial) {
    data.participants = [];
  }

  if (
    partial &&
    data.endsAt instanceof Date &&
    data.startsAt instanceof Date &&
    data.endsAt < data.startsAt
  ) {
    throw invalidEvent('endsAt cannot be before startsAt');
  }

  return data;
}

export function validateCreateEventBody(body: unknown): CreateEventData {
  const data = normalizeEvent(parseJson(createValidator, body, 'event'), false);
  if (!data.type || !data.title || !(data.startsAt instanceof Date)) {
    throw invalidEvent('type, title, and startsAt are required');
  }
  return {
    ...data,
    type: data.type,
    title: data.title,
    startsAt: data.startsAt,
    participants: data.participants ?? [],
  };
}

export function validateUpdateEventBody(body: unknown): EventWriteData {
  return normalizeEvent(parseJson(updateValidator, body, 'event'), true);
}

export function validateEventListQuery(query: EventListQuery): EventListFilters {
  const filters: EventListFilters = {};

  if (query.type !== undefined) {
    if (typeof query.type !== 'string' || !eventTypes.includes(query.type as EventType)) {
      throw invalidEvent('Invalid event type');
    }
    filters.type = query.type as EventType;
  }

  if (query.applicationId !== undefined) {
    if (typeof query.applicationId !== 'string' || !ObjectId.isValid(query.applicationId)) {
      throw invalidEvent('Invalid applicationId');
    }
    filters.applicationId = new ObjectId(query.applicationId);
  }

  if (query.from !== undefined || query.to !== undefined) {
    const startsAt: NonNullable<EventListFilters['startsAt']> = {};
    if (typeof query.from === 'string') {
      const from = new Date(query.from);
      if (Number.isNaN(from.getTime())) throw invalidEvent('Invalid from date');
      startsAt.$gte = from;
    }
    if (typeof query.to === 'string') {
      const to = new Date(query.to);
      if (Number.isNaN(to.getTime())) throw invalidEvent('Invalid to date');
      startsAt.$lte = to;
    }
    filters.startsAt = startsAt;
  }

  return filters;
}
