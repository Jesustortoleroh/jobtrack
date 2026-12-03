import { Router, type Request } from 'express';
import { ObjectId } from 'mongodb';
import { requireAuth } from '../auth.ts';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';

const router: Router = Router();

function userId(req: Request): string {
  const id = req.auth?.user.id;
  if (!id) throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  return id;
}

function routeParam(req: Request, name: string): string {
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

function optionalString(
  input: Record<string, unknown>,
  key: string,
  maxLength: number,
): string | null | undefined {
  if (!(key in input)) return undefined;
  if (input[key] === null) return null;
  if (typeof input[key] !== 'string') {
    throw new CustomError({
      message: `${key} must be a string or null`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  const value = input[key].trim();
  if (value.length > maxLength) {
    throw new CustomError({
      message: `${key} must be ${maxLength} characters or fewer`,
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  return value || null;
}

function validateResumeBody(body: unknown, partial = false): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new CustomError({
      message: 'Request body must be a JSON object',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }

  const input = body as Record<string, unknown>;
  const update: Record<string, unknown> = {};
  const allowed = new Set(['name', 'version', 'fileUrl', 'notes']);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw new CustomError({
        message: `Unknown resume field: ${key}`,
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
  }

  for (const [key, maxLength] of [
    ['name', 150],
    ['version', 100],
  ] as const) {
    const value = optionalString(input, key, maxLength);
    if (value !== undefined) {
      if (!value) {
        throw new CustomError({ message: `${key} is required`, statusCode: 400, code: 'ERR_VALID' });
      }
      update[key] = value;
    } else if (!partial) {
      throw new CustomError({ message: `${key} is required`, statusCode: 400, code: 'ERR_VALID' });
    }
  }

  for (const [key, maxLength] of [
    ['fileUrl', 500],
    ['notes', 5000],
  ] as const) {
    const value = optionalString(input, key, maxLength);
    if (value !== undefined) update[key] = value;
    else if (!partial) update[key] = null;
  }

  return update;
}

async function ownedResume(req: Request, resumeId: string) {
  if (!ObjectId.isValid(resumeId)) {
    throw new CustomError({ message: 'Resume not found', statusCode: 404, code: 'ERR_NF' });
  }
  const _id = new ObjectId(resumeId);
  const resume = await getDatabase().collection('resumes').findOne({ _id, userId: userId(req) });
  if (!resume) throw new CustomError({ message: 'Resume not found', statusCode: 404, code: 'ERR_NF' });
  return { _id, resume };
}

async function ensureUniqueVersion(
  req: Request,
  name: string,
  version: string,
  excludeId?: ObjectId,
) {
  const filter: Record<string, unknown> = { userId: userId(req), name, version };
  if (excludeId) filter._id = { $ne: excludeId };
  const duplicate = await getDatabase().collection('resumes').findOne(filter);
  if (duplicate) {
    throw new CustomError({
      message: 'A resume with this name and version already exists',
      statusCode: 409,
      code: 'ERR_VALID',
    });
  }
}

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const id = userId(req);
    const resumes = await getDatabase()
      .collection('resumes')
      .aggregate([
        { $match: { userId: id } },
        {
          $lookup: {
            from: 'applications',
            let: { resumeId: '$_id' },
            pipeline: [
              { $match: { $expr: { $eq: ['$resumeId', '$$resumeId'] }, userId: id } },
              { $count: 'count' },
            ],
            as: 'usage',
          },
        },
        { $addFields: { applicationCount: { $ifNull: [{ $arrayElemAt: ['$usage.count', 0] }, 0] } } },
        { $project: { usage: 0 } },
        { $sort: { name: 1, version: 1 } },
      ])
      .toArray();
    res.json({ data: resumes });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const update = validateResumeBody(req.body);
    const name = update.name as string;
    const version = update.version as string;
    await ensureUniqueVersion(req, name, version);
    const now = new Date();
    const document = { ...update, userId: userId(req), createdAt: now, updatedAt: now };
    const result = await getDatabase().collection('resumes').insertOne(document);
    res.status(201).json({ data: { ...document, _id: result.insertedId } });
  } catch (error) {
    next(error);
  }
});

router.get('/:resumeId', async (req, res, next) => {
  try {
    const { _id, resume } = await ownedResume(req, routeParam(req, 'resumeId'));
    const applications = await getDatabase()
      .collection('applications')
      .find({ resumeId: _id, userId: userId(req) })
      .sort({ updatedAt: -1 })
      .toArray();
    res.json({ data: { ...resume, applications } });
  } catch (error) {
    next(error);
  }
});

router.patch('/:resumeId', async (req, res, next) => {
  try {
    const { _id, resume } = await ownedResume(req, routeParam(req, 'resumeId'));
    const update = validateResumeBody(req.body, true);
    const name = (update.name as string | undefined) ?? (resume.name as string);
    const version = (update.version as string | undefined) ?? (resume.version as string);
    await ensureUniqueVersion(req, name, version, _id);
    const result = await getDatabase()
      .collection('resumes')
      .findOneAndUpdate(
        { _id, userId: userId(req) },
        { $set: { ...update, updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.delete('/:resumeId', async (req, res, next) => {
  try {
    const { _id } = await ownedResume(req, routeParam(req, 'resumeId'));
    const applicationCount = await getDatabase()
      .collection('applications')
      .countDocuments({ resumeId: _id, userId: userId(req) });
    if (applicationCount) {
      throw new CustomError({
        message: 'Resume is in use by one or more applications; reassign them before deleting it',
        statusCode: 409,
        code: 'ERR_VALID',
      });
    }
    await getDatabase().collection('resumes').deleteOne({ _id, userId: userId(req) });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
