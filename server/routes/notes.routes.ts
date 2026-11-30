import { Router, type Request } from 'express';
import { ObjectId } from 'mongodb';
import { requireAuth } from '../auth.ts';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import type { Document } from 'mongodb';

const router: Router = Router();
const noteTypes = ['general', 'contact', 'status_change'] as const;

function getCreatedAt(document: Document): Date {
  const value: unknown = document.createdAt;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  throw new Error('Stored activity record has an invalid createdAt value');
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

function validateNoteBody(body: unknown, partial = false): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new CustomError({
      message: 'Request body must be a JSON object',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  }
  const input = body as Record<string, unknown>;
  const update: Record<string, unknown> = {};

  if ('body' in input) {
    if (typeof input.body !== 'string' || !input.body.trim()) {
      throw new CustomError({ message: 'body is required', statusCode: 400, code: 'ERR_VALID' });
    }
    if (input.body.length > 5000)
      throw new CustomError({
        message: 'body must be 5000 characters or fewer',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    update.body = input.body.trim();
  } else if (!partial) {
    throw new CustomError({ message: 'body is required', statusCode: 400, code: 'ERR_VALID' });
  }

  if ('noteType' in input) {
    if (
      typeof input.noteType !== 'string' ||
      !noteTypes.includes(input.noteType as (typeof noteTypes)[number])
    ) {
      throw new CustomError({ message: 'Invalid note type', statusCode: 400, code: 'ERR_VALID' });
    }
    update.noteType = input.noteType;
  } else if (!partial) {
    update.noteType = 'general';
  }

  if ('contactId' in input) {
    if (
      input.contactId !== null &&
      (typeof input.contactId !== 'string' || !ObjectId.isValid(input.contactId))
    ) {
      throw new CustomError({
        message: 'contactId must be a valid ID or null',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    }
    update.contactId = input.contactId === null ? null : new ObjectId(input.contactId);
  }
  return update;
}

router.use(requireAuth);

router.get('/applications/:applicationId/notes', async (req, res, next) => {
  try {
    const applicationId = await ownedApplication(req, routeParam(req, 'applicationId'));
    const notes = await getDatabase()
      .collection('notes')
      .find({ applicationId, userId: userId(req) })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ data: notes });
  } catch (error) {
    next(error);
  }
});

router.post('/applications/:applicationId/notes', async (req, res, next) => {
  try {
    const applicationId = await ownedApplication(req, routeParam(req, 'applicationId'));
    const update = validateNoteBody(req.body);
    if (update.contactId instanceof ObjectId) {
      const contact = await getDatabase()
        .collection('contacts')
        .findOne({ _id: update.contactId, userId: userId(req) });
      if (!contact)
        throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    }
    const now = new Date();
    const document = {
      ...update,
      applicationId,
      userId: userId(req),
      contactId: update.contactId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    const result = await getDatabase().collection('notes').insertOne(document);
    res.status(201).json({ data: { ...document, _id: result.insertedId } });
  } catch (error) {
    next(error);
  }
});

router.patch('/notes/:noteId', async (req, res, next) => {
  try {
    const noteId = routeParam(req, 'noteId');
    if (!ObjectId.isValid(noteId))
      throw new CustomError({ message: 'Note not found', statusCode: 404, code: 'ERR_NF' });
    const update = validateNoteBody(req.body, true);
    if (update.contactId instanceof ObjectId) {
      const contact = await getDatabase()
        .collection('contacts')
        .findOne({ _id: update.contactId, userId: userId(req) });
      if (!contact)
        throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    }
    const result = await getDatabase()
      .collection('notes')
      .findOneAndUpdate(
        { _id: new ObjectId(noteId), userId: userId(req) },
        { $set: { ...update, updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
    if (!result)
      throw new CustomError({ message: 'Note not found', statusCode: 404, code: 'ERR_NF' });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.delete('/notes/:noteId', async (req, res, next) => {
  try {
    const noteId = routeParam(req, 'noteId');
    if (!ObjectId.isValid(noteId))
      throw new CustomError({ message: 'Note not found', statusCode: 404, code: 'ERR_NF' });
    const result = await getDatabase()
      .collection('notes')
      .deleteOne({ _id: new ObjectId(noteId), userId: userId(req) });
    if (!result.deletedCount)
      throw new CustomError({ message: 'Note not found', statusCode: 404, code: 'ERR_NF' });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.get('/applications/:applicationId/activity', async (req, res, next) => {
  try {
    const applicationId = await ownedApplication(req, routeParam(req, 'applicationId'));
    const db = getDatabase();
    const [notes, events] = await Promise.all([
      db
        .collection('notes')
        .find({ applicationId, userId: userId(req) })
        .toArray(),
      db
        .collection('events')
        .find({ applicationId, userId: userId(req) })
        .toArray(),
    ]);
    const activity = [
      ...notes.map((note) => ({ type: 'note', createdAt: getCreatedAt(note), data: note })),
      ...events.map((event) => ({ type: 'event', createdAt: getCreatedAt(event), data: event })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ data: activity });
  } catch (error) {
    next(error);
  }
});

export default router;
