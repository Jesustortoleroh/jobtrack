import { ObjectId } from 'mongodb';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import type { CreateEventData, EventListFilters, EventWriteData } from '../models/event.schema.ts';

function eventNotFound(): never {
  throw new CustomError({ message: 'Event not found', statusCode: 404, code: 'ERR_NF' });
}

function applicationNotFound(): never {
  throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
}

function parseEventId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) eventNotFound();
  return new ObjectId(id);
}

export async function getOwnedApplicationId(applicationId: string, userId: string) {
  if (!ObjectId.isValid(applicationId)) applicationNotFound();
  const _id = new ObjectId(applicationId);
  const application = await getDatabase().collection('applications').findOne({ _id, userId });
  if (!application) applicationNotFound();
  return _id;
}

export async function listEvents(userId: string, filters: EventListFilters) {
  const query: Record<string, unknown> = { userId };
  if (filters.type !== undefined) query.type = filters.type;
  if (filters.applicationId !== undefined) query.applicationId = filters.applicationId;
  if (filters.startsAt !== undefined) query.startsAt = filters.startsAt;
  return getDatabase().collection('events').find(query).sort({ startsAt: 1 }).toArray();
}

export async function createEvent(applicationId: ObjectId, data: CreateEventData, userId: string) {
  const now = new Date();
  const document = { ...data, applicationId, userId, createdAt: now, updatedAt: now };
  const result = await getDatabase().collection('events').insertOne(document);
  return { ...document, _id: result.insertedId };
}

export async function getEventById(id: string, userId: string) {
  const event = await getDatabase()
    .collection('events')
    .findOne({ _id: parseEventId(id), userId });
  if (!event) eventNotFound();
  return event;
}

export async function updateEvent(id: string, data: EventWriteData, userId: string) {
  const result = await getDatabase()
    .collection('events')
    .findOneAndUpdate(
      { _id: parseEventId(id), userId },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
  if (!result) eventNotFound();
  return result;
}

export async function deleteEvent(id: string, userId: string): Promise<void> {
  const result = await getDatabase()
    .collection('events')
    .deleteOne({ _id: parseEventId(id), userId });
  if (!result.deletedCount) eventNotFound();
}
