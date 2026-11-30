import { Router, type Request, type Response, type NextFunction } from 'express';
import { ObjectId } from 'mongodb';
import { requireAuth } from '../auth.ts';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';

const router: Router = Router();

const statuses = ['wishlist', 'applied', 'interviewing', 'offer', 'closed'] as const;
const priorities = ['low', 'medium', 'high'] as const;
const workArrangements = ['onsite', 'hybrid', 'remote'] as const;

function getUserId(req: Request): string {
  const userId = req.auth?.user.id;
  if (!userId) {
    throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  }
  return userId;
}

function getRouteParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string' || !value) {
    throw new CustomError({
      message: 'Invalid route parameter',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return value;
}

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
  if (typeof body[key] !== 'string')
    throw new CustomError({
      message: `${key} must be a string or null`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  const value = body[key].trim();
  if (value.length > maxLength)
    throw new CustomError({
      message: `${key} must be ${maxLength} characters or fewer`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  return value || null;
}

function optionalDate(body: Record<string, unknown>, key: string): Date | null | undefined {
  if (!(key in body)) return undefined;
  if (body[key] === null) return null;
  if (typeof body[key] !== 'string')
    throw new CustomError({
      message: `${key} must be a date string or null`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  const date = new Date(body[key]);
  if (Number.isNaN(date.getTime()))
    throw new CustomError({
      message: `${key} must be a valid date`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  return date;
}

function optionalNumber(body: Record<string, unknown>, key: string): number | null | undefined {
  if (!(key in body)) return undefined;
  if (body[key] === null) return null;
  if (typeof body[key] !== 'number' || !Number.isFinite(body[key]))
    throw new CustomError({
      message: `${key} must be a number or null`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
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
    if (!company && !partial)
      throw new CustomError({ message: 'company is required', statusCode: 400, code: 'ERR_VALID' });
    if (company !== undefined) update.company = company;
  }

  const jobTitle = optionalString(input, 'jobTitle', 150);
  if (jobTitle !== undefined) {
    if (!jobTitle && !partial)
      throw new CustomError({
        message: 'jobTitle is required',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    update.jobTitle = jobTitle;
  }

  if ('status' in input) {
    if (!isOneOf(input.status, statuses))
      throw new CustomError({
        message: 'Invalid application status',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    update.status = input.status;
  } else if (!partial) {
    update.status = 'wishlist';
  }

  if ('priority' in input) {
    if (!isOneOf(input.priority, priorities))
      throw new CustomError({
        message: 'Invalid application priority',
        statusCode: 400,
        code: 'ERR_VALID',
      });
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

async function validateResume(req: Request, resumeId: unknown) {
  if (!(resumeId instanceof ObjectId)) return;
  const resume = await getDatabase()
    .collection('resumes')
    .findOne({ _id: resumeId, userId: getUserId(req) });
  if (!resume)
    throw new CustomError({ message: 'Resume not found', statusCode: 404, code: 'ERR_NF' });
}

router.use(requireAuth);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = getUserId(req);
    const db = getDatabase();
    const filter: Record<string, unknown> = { userId };

    if (req.query.status !== undefined) {
      if (!isOneOf(req.query.status, statuses))
        throw new CustomError({
          message: 'Invalid application status',
          statusCode: 400,
          code: 'ERR_VALID',
        });
      filter.status = req.query.status;
    }
    if (req.query.search) {
      if (typeof req.query.search !== 'string')
        throw new CustomError({
          message: 'search must be a string',
          statusCode: 400,
          code: 'ERR_VALID',
        });
      const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { company: { $regex: escaped, $options: 'i' } },
        { jobTitle: { $regex: escaped, $options: 'i' } },
      ];
    }

    const page = queryInteger(req.query.page, 'page', 1);
    const limit = Math.min(100, queryInteger(req.query.limit, 'limit', 20));
    const sortOptions: Record<string, Record<string, 1 | -1>> = {
      newest: { createdAt: -1 },
      dateApplied: { dateApplied: -1 },
      nextActionAt: { nextActionAt: 1 },
      company: { company: 1 },
      role: { jobTitle: 1 },
    };
    const sortName = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
    const sort = sortOptions[sortName] ?? sortOptions.newest ?? { createdAt: -1 };

    const collection = db.collection('applications');
    const [items, total] = await Promise.all([
      collection
        .find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      collection.countDocuments(filter),
    ]);
    res.json({ data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const update = validateApplicationBody(req.body);
    await validateResume(req, update.resumeId);
    const now = new Date();
    const document = {
      ...update,
      userId: getUserId(req),
      tags: update.tags ?? [],
      createdAt: now,
      updatedAt: now,
    };
    const result = await getDatabase().collection('applications').insertOne(document);
    res.status(201).json({ data: { ...document, _id: result.insertedId } });
  } catch (error) {
    next(error);
  }
});

router.get('/:applicationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const applicationId = getRouteParam(req, 'applicationId');
    if (!ObjectId.isValid(applicationId))
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    const userId = getUserId(req);
    const _id = new ObjectId(applicationId);
    const db = getDatabase();
    const application = await db.collection('applications').findOne({ _id, userId });
    if (!application)
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });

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
    res.json({ data: { ...application, resume: resume ?? null, related: { events, notes } } });
  } catch (error) {
    next(error);
  }
});

router.patch('/:applicationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const applicationId = getRouteParam(req, 'applicationId');
    if (!ObjectId.isValid(applicationId))
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    const update = validateApplicationBody(req.body, true);
    await validateResume(req, update.resumeId);
    const _id = new ObjectId(applicationId);
    const result = await getDatabase()
      .collection('applications')
      .findOneAndUpdate(
        { _id, userId: getUserId(req) },
        { $set: { ...update, updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
    if (!result)
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.patch('/:applicationId/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const applicationId = getRouteParam(req, 'applicationId');
    if (!ObjectId.isValid(applicationId))
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    const status = (req.body as Record<string, unknown> | undefined)?.status;
    if (!isOneOf(status, statuses))
      throw new CustomError({
        message: 'Invalid application status',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    const result = await getDatabase()
      .collection('applications')
      .findOneAndUpdate(
        { _id: new ObjectId(applicationId), userId: getUserId(req) },
        { $set: { status, updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
    if (!result)
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.delete('/:applicationId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const applicationId = getRouteParam(req, 'applicationId');
    if (!ObjectId.isValid(applicationId))
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    const userId = getUserId(req);
    const _id = new ObjectId(applicationId);
    const db = getDatabase();
    const existing = await db.collection('applications').findOne({ _id, userId });
    if (!existing)
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    await Promise.all([
      db.collection('events').deleteMany({ applicationId: _id, userId }),
      db.collection('notes').deleteMany({ applicationId: _id, userId }),
      db.collection('applications').deleteOne({ _id, userId }),
    ]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
