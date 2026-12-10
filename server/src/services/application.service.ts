import { ObjectId } from 'mongodb';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import EntityNotFoundError from '../errors/EntityNotFoundError.ts';
import type { ApplicationWriteData, CreateApplicationData } from '../models/application.schema.ts';

const statuses = ['wishlist', 'applied', 'interviewing', 'offer', 'closed'] as const;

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

export async function createApplication(data: CreateApplicationData, userId: string) {
  await validateResume(data.resumeId, userId);

  const now = new Date();
  const document = {
    ...data,
    userId,
    status: data.status ?? 'wishlist',
    priority: data.priority ?? 'medium',
    tags: data.tags ?? [],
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

export async function updateApplication(id: string, data: ApplicationWriteData, userId: string) {
  if (!ObjectId.isValid(id)) throwApplicationNotFound();

  await validateResume(data.resumeId, userId);
  const result = await getDatabase()
    .collection('applications')
    .findOneAndUpdate(
      { _id: new ObjectId(id), userId },
      { $set: { ...data, updatedAt: new Date() } },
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
    // Contacts stay, but they should no longer point at the deleted application.
    db
      .collection<{ userId: string; applicationIds: ObjectId[] }>('contacts')
      .updateMany({ applicationIds: _id, userId }, { $pull: { applicationIds: _id } }),
    db.collection('applications').deleteOne({ _id, userId }),
  ]);
}
