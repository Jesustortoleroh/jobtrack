import { ObjectId } from 'mongodb';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import EntityNotFoundError from '../errors/EntityNotFoundError.ts';

const statuses = ['wishlist', 'applied', 'interviewing', 'offer', 'closed'] as const;
const priorities = ['low', 'medium', 'high'] as const;
const workArrangements = ['onsite', 'hybrid', 'remote'] as const;

export type ApplicationListQuery = {
  status?: unknown;
  search?: unknown;
  page?: unknown;
  limit?: unknown;
  sort?: unknown;
};

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && allowed.includes(value as T);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

function queryInteger(value: unknown, key: string, defaultValue: number): number {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new CustomError({
      message: `${key} must be a positive integer`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new CustomError({
      message: `${key} must be a positive integer`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return parsed;
}

function optionalString(
  body: Record<string, unknown>,
  key: string,
  maxLength: number,
): string | null | undefined {
  if (!(key in body)) return undefined;
  if (body[key] === null) return null;
  if (typeof body[key] !== 'string') {
    throw new CustomError({
      message: `${key} must be a string or null`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  const value = body[key].trim();
  if (value.length > maxLength) {
    throw new CustomError({
      message: `${key} must be ${maxLength} characters or fewer`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return value || null;
}

function optionalDate(body: Record<string, unknown>, key: string): Date | null | undefined {
  if (!(key in body)) return undefined;
  if (body[key] === null) return null;
  if (typeof body[key] !== 'string') {
    throw new CustomError({
      message: `${key} must be a date string or null`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  const date = new Date(body[key]);
  if (Number.isNaN(date.getTime())) {
    throw new CustomError({
      message: `${key} must be a valid date`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return date;
}

function optionalNumber(body: Record<string, unknown>, key: string): number | null | undefined {
  if (!(key in body)) return undefined;
  if (body[key] === null) return null;
  if (typeof body[key] !== 'number' || !Number.isFinite(body[key])) {
    throw new CustomError({
      message: `${key} must be a number or null`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return body[key];
}

function validateApplicationBody(body: unknown, partial = false): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new CustomError({
      message: 'Request body must be a JSON object',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }

  const input = body as Record<string, unknown>;
  const update: Record<string, unknown> = {};
  const allowed = new Set([
    'resumeId',
    'company',
    'jobTitle',
    'status',
    'priority',
    'postingUrl',
    'location',
    'workArrangement',
    'salaryMin',
    'salaryMax',
    'salaryCurrency',
    'description',
    'dateApplied',
    'nextAction',
    'nextActionAt',
    'tags',
    'closedReason',
  ]);

  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw new CustomError({
        message: `Unknown application field: ${key}`,
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
  }

  if (!partial) {
    for (const key of ['company', 'jobTitle']) {
      if (typeof input[key] !== 'string' || !input[key].trim()) {
        throw new CustomError({
          message: `${key} is required`,
          statusCode: 400,
          code: 'ERR_VALID',
        });
      }
    }
  }

  const company = optionalString(input, 'company', 150);
  if (company !== undefined) {
    if (!company && !partial) {
      throw new CustomError({
        message: 'company is required',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.company = company;
  }

  const jobTitle = optionalString(input, 'jobTitle', 150);
  if (jobTitle !== undefined) {
    if (!jobTitle && !partial) {
      throw new CustomError({
        message: 'jobTitle is required',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.jobTitle = jobTitle;
  }

  if ('status' in input) {
    if (!isOneOf(input.status, statuses)) {
      throw new CustomError({
        message: 'Invalid application status',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.status = input.status;
  } else if (!partial) {
    update.status = 'wishlist';
  }

  if ('priority' in input) {
    if (!isOneOf(input.priority, priorities)) {
      throw new CustomError({
        message: 'Invalid application priority',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.priority = input.priority;
  } else if (!partial) {
    update.priority = 'medium';
  }

  for (const [key, maxLength] of [
    ['postingUrl', 500],
    ['location', 150],
    ['salaryCurrency', 10],
    ['nextAction', 200],
    ['closedReason', 500],
  ] as const) {
    const value = optionalString(input, key, maxLength);
    if (value !== undefined) update[key] = value;
  }

  const description = optionalString(input, 'description', 5000);
  if (description !== undefined) update.description = description;

  if ('workArrangement' in input) {
    if (input.workArrangement !== null && !isOneOf(input.workArrangement, workArrangements)) {
      throw new CustomError({
        message: 'Invalid work arrangement',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.workArrangement = input.workArrangement;
  }

  for (const key of ['salaryMin', 'salaryMax']) {
    const value = optionalNumber(input, key);
    if (value !== undefined) update[key] = value;
  }

  for (const key of ['dateApplied', 'nextActionAt']) {
    const value = optionalDate(input, key);
    if (value !== undefined) update[key] = value;
  }

  if ('tags' in input) {
    if (!isStringArray(input.tags) || input.tags.some((tag) => tag.length > 50)) {
      throw new CustomError({
        message: 'tags must be an array of strings up to 50 characters',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.tags = [...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))];
  }

  if ('resumeId' in input) {
    if (
      input.resumeId !== null &&
      (typeof input.resumeId !== 'string' || !ObjectId.isValid(input.resumeId))
    ) {
      throw new CustomError({
        message: 'resumeId must be a valid ID or null',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.resumeId = input.resumeId === null ? null : new ObjectId(input.resumeId);
  }

  return update;
}

function throwApplicationNotFound(): never {
  throw new EntityNotFoundError({
    message: 'Application not found',
    statusCode: 404,
    code: 'ERR_NF',
  });
}

async function validateResume(resumeId: unknown, userId: string): Promise<void> {
  if (!(resumeId instanceof ObjectId)) return;
  const resume = await getDatabase().collection('resumes').findOne({ _id: resumeId, userId });
  if (!resume) {
    throw new EntityNotFoundError({
      message: 'Resume not found',
      statusCode: 404,
      code: 'ERR_NF',
    });
  }
}

export async function createApplication(data: unknown, userId: string) {
  const update = validateApplicationBody(data);
  await validateResume(update.resumeId, userId);

  const now = new Date();
  const document = {
    ...update,
    userId,
    tags: update.tags ?? [],
    createdAt: now,
    updatedAt: now,
  };
  const result = await getDatabase().collection('applications').insertOne(document);
  return { ...document, _id: result.insertedId };
}

export async function getApplicationsByUserId(userId: string, query: ApplicationListQuery = {}) {
  const filter: Record<string, unknown> = { userId };

  if (query.status !== undefined) {
    if (!isOneOf(query.status, statuses)) {
      throw new CustomError({
        message: 'Invalid application status',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    filter.status = query.status;
  }
  if (query.search) {
    if (typeof query.search !== 'string') {
      throw new CustomError({
        message: 'search must be a string',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { company: { $regex: escaped, $options: 'i' } },
      { jobTitle: { $regex: escaped, $options: 'i' } },
    ];
  }

  const page = queryInteger(query.page, 'page', 1);
  const limit = Math.min(100, queryInteger(query.limit, 'limit', 20));
  const sortOptions: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    dateApplied: { dateApplied: -1 },
    nextActionAt: { nextActionAt: 1 },
    company: { company: 1 },
    role: { jobTitle: 1 },
  };
  const sortName = typeof query.sort === 'string' ? query.sort : 'newest';
  const sort = sortOptions[sortName] ?? sortOptions.newest ?? { createdAt: -1 };

  const collection = getDatabase().collection('applications');
  const [items, total] = await Promise.all([
    collection
      .find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);
  return { data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getApplicationById(id: string, userId: string) {
  if (!ObjectId.isValid(id)) throwApplicationNotFound();

  const _id = new ObjectId(id);
  const db = getDatabase();
  const application = await db.collection('applications').findOne({ _id, userId });
  if (!application) throwApplicationNotFound();

  const [events, notes, resume] = await Promise.all([
    db
      .collection('events')
      .find({ applicationId: _id, userId })
      .sort({ startsAt: 1 })
      .limit(10)
      .toArray(),
    db
      .collection('notes')
      .find({ applicationId: _id, userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray(),
    application.resumeId instanceof ObjectId
      ? db.collection('resumes').findOne({ _id: application.resumeId, userId })
      : Promise.resolve(null),
  ]);

  return { ...application, resume: resume ?? null, related: { events, notes } };
}

export async function updateApplication(id: string, data: unknown, userId: string) {
  if (!ObjectId.isValid(id)) throwApplicationNotFound();

  const update = validateApplicationBody(data, true);
  await validateResume(update.resumeId, userId);
  const result = await getDatabase()
    .collection('applications')
    .findOneAndUpdate(
      { _id: new ObjectId(id), userId },
      { $set: { ...update, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
  if (!result) throwApplicationNotFound();
  return result;
}

export async function deleteApplication(id: string, userId: string): Promise<void> {
  if (!ObjectId.isValid(id)) throwApplicationNotFound();

  const _id = new ObjectId(id);
  const db = getDatabase();
  const existing = await db.collection('applications').findOne({ _id, userId });
  if (!existing) throwApplicationNotFound();

  await Promise.all([
    db.collection('events').deleteMany({ applicationId: _id, userId }),
    db.collection('notes').deleteMany({ applicationId: _id, userId }),
    db.collection('applications').deleteOne({ _id, userId }),
  ]);
}
