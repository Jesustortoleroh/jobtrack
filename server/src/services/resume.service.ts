import { GridFSBucket, ObjectId, type Document } from 'mongodb';
import type { Readable } from 'node:stream';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import type { CreateResumeData, ResumeWriteData } from '../models/resume.schema.ts';

function resumeNotFound(): never {
  throw new CustomError({ message: 'Resume not found', statusCode: 404, code: 'ERR_NF' });
}

export type UploadedResumeFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

/** Resume files are stored in MongoDB GridFS so they survive server restarts and redeploys. */
function resumeFileBucket(): GridFSBucket {
  return new GridFSBucket(getDatabase(), { bucketName: 'resumeFiles' });
}

async function deleteStoredFile(fileId: unknown): Promise<void> {
  if (!(fileId instanceof ObjectId)) return;
  try {
    await resumeFileBucket().delete(fileId);
  } catch {
    // The file is already gone; nothing left to clean up.
  }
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
  const { _id, resume } = await getOwnedResume(id, userId);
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
  await deleteStoredFile(resume.fileId);
}

/** Saves an uploaded file for a resume, replacing any file it already had. */
export async function uploadResumeFile(id: string, file: UploadedResumeFile, userId: string) {
  const { _id, resume } = await getOwnedResume(id, userId);

  const fileId = new ObjectId();
  await new Promise<void>((resolve, reject) => {
    const upload = resumeFileBucket().openUploadStreamWithId(fileId, file.originalname, {
      metadata: { userId, resumeId: _id, contentType: file.mimetype },
    });
    upload.once('finish', () => resolve());
    upload.once('error', reject);
    upload.end(file.buffer);
  });

  const result = await getDatabase()
    .collection('resumes')
    .findOneAndUpdate(
      { _id, userId },
      {
        $set: {
          fileId,
          fileName: file.originalname,
          fileType: file.mimetype,
          fileSize: file.size,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    );
  if (!result) {
    await deleteStoredFile(fileId);
    resumeNotFound();
  }
  await deleteStoredFile(resume.fileId);
  return result;
}

/** Removes a resume's uploaded file but keeps the resume itself. */
export async function removeResumeFile(id: string, userId: string) {
  const { _id, resume } = await getOwnedResume(id, userId);
  const result = await getDatabase()
    .collection('resumes')
    .findOneAndUpdate(
      { _id, userId },
      {
        $unset: { fileId: '', fileName: '', fileType: '', fileSize: '' },
        $set: { updatedAt: new Date() },
      },
      { returnDocument: 'after' },
    );
  if (!result) resumeNotFound();
  await deleteStoredFile(resume.fileId);
  return result;
}

/** Opens a resume's uploaded file for download. */
export async function openResumeFile(
  id: string,
  userId: string,
): Promise<{ stream: Readable; fileName: string; fileType: string; fileSize: number }> {
  const { resume } = await getOwnedResume(id, userId);
  if (!(resume.fileId instanceof ObjectId)) {
    throw new CustomError({ message: 'This resume has no file', statusCode: 404, code: 'ERR_NF' });
  }
  return {
    stream: resumeFileBucket().openDownloadStream(resume.fileId),
    fileName: typeof resume.fileName === 'string' ? resume.fileName : 'resume',
    fileType: typeof resume.fileType === 'string' ? resume.fileType : 'application/octet-stream',
    fileSize: typeof resume.fileSize === 'number' ? resume.fileSize : 0,
  };
}
