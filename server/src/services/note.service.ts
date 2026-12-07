import { ObjectId, type Document } from 'mongodb';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import type { CreateNoteData, NoteWriteData } from '../models/note.schema.ts';

function applicationNotFound(): never {
  throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
}

function noteNotFound(): never {
  throw new CustomError({ message: 'Note not found', statusCode: 404, code: 'ERR_NF' });
}

function contactNotFound(): never {
  throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
}

function parseNoteId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) noteNotFound();
  return new ObjectId(id);
}

async function getOwnedApplicationId(applicationId: string, userId: string): Promise<ObjectId> {
  if (!ObjectId.isValid(applicationId)) applicationNotFound();
  const _id = new ObjectId(applicationId);
  const application = await getDatabase().collection('applications').findOne({ _id, userId });
  if (!application) applicationNotFound();
  return _id;
}

async function validateContactId(contactId: ObjectId | null | undefined, userId: string) {
  if (!contactId) return;
  const contact = await getDatabase().collection('contacts').findOne({ _id: contactId, userId });
  if (!contact) contactNotFound();
}

function getCreatedAt(document: Document): Date {
  const value: unknown = document.createdAt;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  throw new Error('Stored activity record has an invalid createdAt value');
}

export async function listNotes(applicationId: string, userId: string) {
  const _id = await getOwnedApplicationId(applicationId, userId);
  return getDatabase()
    .collection('notes')
    .find({ applicationId: _id, userId })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function createNote(applicationId: string, data: CreateNoteData, userId: string) {
  const applicationObjectId = await getOwnedApplicationId(applicationId, userId);
  await validateContactId(data.contactId, userId);
  const now = new Date();
  const document = {
    ...data,
    applicationId: applicationObjectId,
    userId,
    contactId: data.contactId ?? null,
    createdAt: now,
    updatedAt: now,
  };
  const result = await getDatabase().collection('notes').insertOne(document);
  return { ...document, _id: result.insertedId };
}

export async function updateNote(id: string, data: NoteWriteData, userId: string) {
  await validateContactId(data.contactId, userId);
  const result = await getDatabase()
    .collection('notes')
    .findOneAndUpdate(
      { _id: parseNoteId(id), userId },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
  if (!result) noteNotFound();
  return result;
}

export async function deleteNote(id: string, userId: string): Promise<void> {
  const result = await getDatabase()
    .collection('notes')
    .deleteOne({ _id: parseNoteId(id), userId });
  if (!result.deletedCount) noteNotFound();
}

export async function getApplicationActivity(applicationId: string, userId: string) {
  const _id = await getOwnedApplicationId(applicationId, userId);
  const db = getDatabase();
  const [notes, events] = await Promise.all([
    db.collection('notes').find({ applicationId: _id, userId }).toArray(),
    db.collection('events').find({ applicationId: _id, userId }).toArray(),
  ]);
  return [
    ...notes.map((note) => ({ type: 'note', createdAt: getCreatedAt(note), data: note })),
    ...events.map((event) => ({ type: 'event', createdAt: getCreatedAt(event), data: event })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
