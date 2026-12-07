import { type AnySchema } from 'ajv';
import { ObjectId } from 'mongodb';
import CustomError from '../errors/CustomError.ts';
import { ajv, nullableString, parseJson } from './validation.ts';

const statuses = ['wishlist', 'applied', 'interviewing', 'offer', 'closed'] as const;
const priorities = ['low', 'medium', 'high'] as const;
const workArrangements = ['onsite', 'hybrid', 'remote'] as const;

type ApplicationStatus = (typeof statuses)[number];
type ApplicationPriority = (typeof priorities)[number];
type WorkArrangement = (typeof workArrangements)[number];

type ApplicationRequestBody = {
  resumeId?: string | null;
  company?: string | null;
  jobTitle?: string | null;
  status?: ApplicationStatus;
  priority?: ApplicationPriority;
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
};

export type ApplicationWriteData = {
  resumeId?: ObjectId | null;
  company?: string | null;
  jobTitle?: string | null;
  status?: ApplicationStatus;
  priority?: ApplicationPriority;
  postingUrl?: string | null;
  location?: string | null;
  workArrangement?: WorkArrangement | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  description?: string | null;
  dateApplied?: Date | null;
  nextAction?: string | null;
  nextActionAt?: Date | null;
  tags?: string[];
  closedReason?: string | null;
};

export type CreateApplicationData = ApplicationWriteData & {
  company: string;
  jobTitle: string;
};

const applicationProperties: Record<string, AnySchema> = {
  resumeId: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  company: nullableString(150),
  jobTitle: nullableString(150),
  status: { type: 'string', enum: statuses },
  priority: { type: 'string', enum: priorities },
  postingUrl: nullableString(500),
  location: nullableString(150),
  workArrangement: {
    anyOf: [{ type: 'string', enum: workArrangements }, { type: 'null' }],
  },
  salaryMin: { anyOf: [{ type: 'number' }, { type: 'null' }] },
  salaryMax: { anyOf: [{ type: 'number' }, { type: 'null' }] },
  salaryCurrency: nullableString(10),
  description: nullableString(5000),
  dateApplied: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  nextAction: nullableString(200),
  nextActionAt: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  tags: { type: 'array', items: { type: 'string', maxLength: 50 } },
  closedReason: nullableString(500),
};

const applicationCreateSchema: AnySchema = {
  type: 'object',
  properties: {
    ...applicationProperties,
    company: { type: 'string', minLength: 1, maxLength: 150 },
    jobTitle: { type: 'string', minLength: 1, maxLength: 150 },
  },
  required: ['company', 'jobTitle'],
  additionalProperties: false,
};

const applicationUpdateSchema: AnySchema = {
  type: 'object',
  properties: applicationProperties,
  additionalProperties: false,
};

const validateCreateSchema = ajv.compile<ApplicationRequestBody>(applicationCreateSchema);
const validateUpdateSchema = ajv.compile<ApplicationRequestBody>(applicationUpdateSchema);

function prepareStringValues(body: unknown, isCreate: boolean): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;

  const prepared: Record<string, unknown> = { ...body };
  const stringFields = [
    'company',
    'jobTitle',
    'postingUrl',
    'location',
    'salaryCurrency',
    'description',
    'nextAction',
    'closedReason',
  ];

  for (const field of stringFields) {
    const value = prepared[field];
    if (typeof value !== 'string') continue;

    const trimmed = value.trim();
    const requiredOnCreate = isCreate && (field === 'company' || field === 'jobTitle');
    prepared[field] = trimmed || (requiredOnCreate ? '' : null);
  }

  return prepared;
}

function toApplicationWriteData(body: ApplicationRequestBody): ApplicationWriteData {
  const data: ApplicationWriteData = {};

  if ('company' in body) data.company = body.company;
  if ('jobTitle' in body) data.jobTitle = body.jobTitle;
  if ('status' in body) data.status = body.status;
  if ('priority' in body) data.priority = body.priority;
  if ('postingUrl' in body) data.postingUrl = body.postingUrl;
  if ('location' in body) data.location = body.location;
  if ('workArrangement' in body) data.workArrangement = body.workArrangement;
  if ('salaryMin' in body) data.salaryMin = body.salaryMin;
  if ('salaryMax' in body) data.salaryMax = body.salaryMax;
  if ('salaryCurrency' in body) data.salaryCurrency = body.salaryCurrency;
  if ('description' in body) data.description = body.description;
  if ('nextAction' in body) data.nextAction = body.nextAction;
  if ('closedReason' in body) data.closedReason = body.closedReason;

  if ('resumeId' in body) {
    if (body.resumeId === null) {
      data.resumeId = null;
    } else if (typeof body.resumeId === 'string' && ObjectId.isValid(body.resumeId)) {
      data.resumeId = new ObjectId(body.resumeId);
    } else {
      throw new CustomError({
        message: 'resumeId must be a valid ID or null',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
  }

  for (const field of ['dateApplied', 'nextActionAt'] as const) {
    if (!(field in body)) continue;
    const value = body[field];
    if (value === null) {
      data[field] = null;
      continue;
    }
    if (typeof value !== 'string' || Number.isNaN(new Date(value).getTime())) {
      throw new CustomError({
        message: `${field} must be a valid date`,
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    data[field] = new Date(value);
  }

  if ('tags' in body) {
    data.tags = [...new Set((body.tags ?? []).map((tag) => tag.trim()).filter(Boolean))];
  }

  return data;
}

export function validateCreateApplicationBody(body: unknown): CreateApplicationData {
  const prepared = prepareStringValues(body, true);
  const data = toApplicationWriteData(parseJson(validateCreateSchema, prepared, 'application'));
  if (typeof data.company !== 'string' || typeof data.jobTitle !== 'string') {
    throw new CustomError({
      message: 'company and jobTitle are required',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }

  return { ...data, company: data.company, jobTitle: data.jobTitle };
}

export function validateUpdateApplicationBody(body: unknown): ApplicationWriteData {
  const prepared = prepareStringValues(body, false);
  return toApplicationWriteData(parseJson(validateUpdateSchema, prepared, 'application'));
}
