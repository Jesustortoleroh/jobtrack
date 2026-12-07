import { ObjectId, type Document } from 'mongodb';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import type { CreateResumeData, ResumeWriteData } from '../models/resume.schema.ts';

function resumeNotFound(): never {
  throw new CustomError({ message: 'Resume not found', statusCode: 404, code: 'ERR_NF' });
}

function storedString(document: Document, field: string): string {
  const value: unknown = document[field];
  if (typeof value !== 'string') throw new Error(`Stored resume has an invalid ${field} value`);
  return value;
}

function parseResumeId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) resumeNotFound();
  return new ObjectId(id);
}

async function getOwnedResume(id: string, userId: string) {
  const _id = parseResumeId(id);
  const resume = await getDatabase().collection('resumes').findOne({ _id, userId });
  if (!resume) resumeNotFound();
  return { _id, resume };
}

async function ensureUniqueVersion(
  userId: string,
  name: string,
  version: string,
  excludeId?: ObjectId,
): Promise<void> {
  const filter: Record<string, unknown> = { userId, name, version };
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

export async function listResumes(userId: string) {
  return getDatabase()
    .collection('resumes')
    .aggregate([
      { $match: { userId } },
      {
        $lookup: {
          from: 'applications',
          let: { resumeId: '$_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$resumeId', '$$resumeId'] }, userId } },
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
}

export async function createResume(data: CreateResumeData, userId: string) {
  await ensureUniqueVersion(userId, data.name, data.version);
  const now = new Date();
  const document = { ...data, userId, createdAt: now, updatedAt: now };
  const result = await getDatabase().collection('resumes').insertOne(document);
  return { ...document, _id: result.insertedId };
}

export async function getResumeById(id: string, userId: string) {
  const { _id, resume } = await getOwnedResume(id, userId);
  const applications = await getDatabase()
    .collection('applications')
    .find({ resumeId: _id, userId })
    .sort({ updatedAt: -1 })
    .toArray();
  return { ...resume, applications };
}

export async function updateResume(id: string, data: ResumeWriteData, userId: string) {
  const { _id, resume } = await getOwnedResume(id, userId);
  const name = data.name ?? storedString(resume, 'name');
  const version = data.version ?? storedString(resume, 'version');
  await ensureUniqueVersion(userId, name, version, _id);
  const result = await getDatabase()
    .collection('resumes')
    .findOneAndUpdate(
      { _id, userId },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
  if (!result) resumeNotFound();
  return result;
}

export async function deleteResume(id: string, userId: string): Promise<void> {
  const { _id } = await getOwnedResume(id, userId);
  const applicationCount = await getDatabase()
    .collection('applications')
    .countDocuments({ resumeId: _id, userId });
  if (applicationCount) {
    throw new CustomError({
      message: 'Resume is in use by one or more applications; reassign them before deleting it',
      statusCode: 409,
      code: 'ERR_VALID',
    });
  }
  await getDatabase().collection('resumes').deleteOne({ _id, userId });
}
