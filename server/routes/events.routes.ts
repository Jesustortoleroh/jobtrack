import { Router, type Request } from 'express';
import { ObjectId } from 'mongodb';
import { requireAuth } from '../auth.ts';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';

const router: Router = Router();
const eventTypes = ['phone_screen', 'interview', 'assessment', 'follow_up', 'other'] as const;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

function userId(req: Request): string {
  const id = req.auth?.user.id;
  if (!id) throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  return id;
}

function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string')
    throw new CustomError({
      message: 'Invalid route parameter',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  return value;
}

function dateValue(value: unknown, key: string, required = false): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) {
    if (required)
      throw new CustomError({ message: `${key} is required`, statusCode: 400, code: 'ERR_VALID' });
    return null;
  }
  if (typeof value !== 'string')
    throw new CustomError({
      message: `${key} must be a date string`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new CustomError({
      message: `${key} must be a valid date`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  return date;
}

function validateEventBody(body: unknown, partial = false): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new CustomError({
      message: 'Request body must be a JSON object',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  const input = body as Record<string, unknown>;
  const update: Record<string, unknown> = {};
  if ('type' in input) {
    if (
      typeof input.type !== 'string' ||
      !eventTypes.includes(input.type as (typeof eventTypes)[number])
    )
      throw new CustomError({ message: 'Invalid event type', statusCode: 400, code: 'ERR_VALID' });
    update.type = input.type;
  } else if (!partial)
    throw new CustomError({ message: 'type is required', statusCode: 400, code: 'ERR_VALID' });

  if ('title' in input) {
    if (typeof input.title !== 'string' || !input.title.trim() || input.title.length > 150)
      throw new CustomError({
        message: 'title is required and must be 150 characters or fewer',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    update.title = input.title.trim();
  } else if (!partial)
    throw new CustomError({ message: 'title is required', statusCode: 400, code: 'ERR_VALID' });

  if ('startsAt' in input) {
    const startsAt = dateValue(input.startsAt, 'startsAt', true);
    if (startsAt) update.startsAt = startsAt;
  } else if (!partial)
    throw new CustomError({ message: 'startsAt is required', statusCode: 400, code: 'ERR_VALID' });

  for (const key of ['endsAt']) {
    const value = dateValue(input[key], key);
    if (value !== undefined) update[key] = value;
  }
  for (const [key, max] of [
    ['location', 200],
    ['meetingUrl', 500],
    ['outcome', 500],
    ['notes', 5000],
  ] as const) {
    if (key in input) {
      if (input[key] !== null && (typeof input[key] !== 'string' || input[key].length > max))
        throw new CustomError({
          message: `${key} must be a string or null`,
          statusCode: 400,
          code: 'ERR_VALID',
        });
      update[key] = input[key] === null ? null : input[key].trim();
    }
  }
  if ('participants' in input) {
    if (!isStringArray(input.participants))
      throw new CustomError({
        message: 'participants must be an array of strings',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    update.participants = input.participants.map((item) => item.trim()).filter(Boolean);
  } else if (!partial) update.participants = [];
  return update;
}

async function ownedApplication(req: Request, applicationId: string) {
  if (!ObjectId.isValid(applicationId))
    throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
  const _id = new ObjectId(applicationId);
  const application = await getDatabase()
    .collection('applications')
    .findOne({ _id, userId: userId(req) });
  if (!application)
    throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
  return _id;
}

router.use(requireAuth);

router.get('/events', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { userId: userId(req) };
    if (req.query.type !== undefined) {
      if (
        typeof req.query.type !== 'string' ||
        !eventTypes.includes(req.query.type as (typeof eventTypes)[number])
      )
        throw new CustomError({
          message: 'Invalid event type',
          statusCode: 400,
          code: 'ERR_VALID',
        });
      filter.type = req.query.type;
    }
    if (req.query.applicationId !== undefined) {
      if (typeof req.query.applicationId !== 'string' || !ObjectId.isValid(req.query.applicationId))
        throw new CustomError({
          message: 'Invalid applicationId',
          statusCode: 400,
          code: 'ERR_VALID',
        });
      filter.applicationId = new ObjectId(req.query.applicationId);
    }
    if (req.query.from !== undefined || req.query.to !== undefined) {
      filter.startsAt = {};
      if (typeof req.query.from === 'string') {
        const from = new Date(req.query.from);
        if (Number.isNaN(from.getTime()))
          throw new CustomError({
            message: 'Invalid from date',
            statusCode: 400,
            code: 'ERR_VALID',
          });
        (filter.startsAt as Record<string, Date>).$gte = from;
      }
      if (typeof req.query.to === 'string') {
        const to = new Date(req.query.to);
        if (Number.isNaN(to.getTime()))
          throw new CustomError({ message: 'Invalid to date', statusCode: 400, code: 'ERR_VALID' });
        (filter.startsAt as Record<string, Date>).$lte = to;
      }
    }
    const events = await getDatabase()
      .collection('events')
      .find(filter)
      .sort({ startsAt: 1 })
      .toArray();
    res.json({ data: events });
  } catch (error) {
    next(error);
  }
});

router.post('/applications/:applicationId/events', async (req, res, next) => {
  try {
    const applicationId = await ownedApplication(req, routeParam(req, 'applicationId'));
    const update = validateEventBody(req.body);
    const now = new Date();
    const document = {
      ...update,
      applicationId,
      userId: userId(req),
      createdAt: now,
      updatedAt: now,
    };
    const result = await getDatabase().collection('events').insertOne(document);
    res.status(201).json({ data: { ...document, _id: result.insertedId } });
  } catch (error) {
    next(error);
  }
});

router.get('/events/:eventId', async (req, res, next) => {
  try {
    const eventId = routeParam(req, 'eventId');
    if (!ObjectId.isValid(eventId))
      throw new CustomError({ message: 'Event not found', statusCode: 404, code: 'ERR_NF' });
    const event = await getDatabase()
      .collection('events')
      .findOne({ _id: new ObjectId(eventId), userId: userId(req) });
    if (!event)
      throw new CustomError({ message: 'Event not found', statusCode: 404, code: 'ERR_NF' });
    res.json({ data: event });
  } catch (error) {
    next(error);
  }
});

router.patch('/events/:eventId', async (req, res, next) => {
  try {
    const eventId = routeParam(req, 'eventId');
    if (!ObjectId.isValid(eventId))
      throw new CustomError({ message: 'Event not found', statusCode: 404, code: 'ERR_NF' });
    const update = validateEventBody(req.body, true);
    if (
      update.endsAt instanceof Date &&
      update.startsAt instanceof Date &&
      update.endsAt < update.startsAt
    )
      throw new CustomError({
        message: 'endsAt cannot be before startsAt',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    const result = await getDatabase()
      .collection('events')
      .findOneAndUpdate(
        { _id: new ObjectId(eventId), userId: userId(req) },
        { $set: { ...update, updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
    if (!result)
      throw new CustomError({ message: 'Event not found', statusCode: 404, code: 'ERR_NF' });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.delete('/events/:eventId', async (req, res, next) => {
  try {
    const eventId = routeParam(req, 'eventId');
    if (!ObjectId.isValid(eventId))
      throw new CustomError({ message: 'Event not found', statusCode: 404, code: 'ERR_NF' });
    const result = await getDatabase()
      .collection('events')
      .deleteOne({ _id: new ObjectId(eventId), userId: userId(req) });
    if (!result.deletedCount)
      throw new CustomError({ message: 'Event not found', statusCode: 404, code: 'ERR_NF' });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
