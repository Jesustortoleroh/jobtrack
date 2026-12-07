import { ObjectId } from 'mongodb';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';
import type { ContactWriteData, CreateContactData } from '../models/contact.schema.ts';

function contactNotFound(): never {
  throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
}

function applicationNotFound(): never {
  throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
}

function parseContactId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) contactNotFound();
  return new ObjectId(id);
}

function parseApplicationId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) applicationNotFound();
  return new ObjectId(id);
}

function objectIdArray(value: unknown): ObjectId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id: unknown): id is ObjectId => id instanceof ObjectId);
}

async function validateApplicationIds(userId: string, ids: ObjectId[] | undefined): Promise<void> {
  if (!ids) return;
  for (const id of ids) {
    const application = await getDatabase().collection('applications').findOne({ _id: id, userId });
    if (!application) applicationNotFound();
  }
}

export async function listContacts(userId: string, search?: string) {
  const filter: Record<string, unknown> = { userId };
  if (search !== undefined) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { company: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }
  return getDatabase().collection('contacts').find(filter).sort({ name: 1 }).toArray();
}

export async function createContact(data: CreateContactData, userId: string) {
  await validateApplicationIds(userId, data.applicationIds);
  const now = new Date();
  const document = { ...data, userId, createdAt: now, updatedAt: now };
  const result = await getDatabase().collection('contacts').insertOne(document);
  return { ...document, _id: result.insertedId };
}

export async function getContactById(id: string, userId: string) {
  const _id = parseContactId(id);
  const db = getDatabase();
  const contact = await db.collection('contacts').findOne({ _id, userId });
  if (!contact) contactNotFound();

  const linkedApplicationIds = objectIdArray(contact.applicationIds);
  const [applications, notes] = await Promise.all([
    linkedApplicationIds.length
      ? db
          .collection('applications')
          .find({ _id: { $in: linkedApplicationIds }, userId })
          .toArray()
      : Promise.resolve([]),
    db.collection('notes').find({ contactId: _id, userId }).sort({ createdAt: -1 }).toArray(),
  ]);
  return { ...contact, applications, contactNotes: notes };
}

export async function updateContact(id: string, data: ContactWriteData, userId: string) {
  const _id = parseContactId(id);
  await validateApplicationIds(userId, data.applicationIds);
  const result = await getDatabase()
    .collection('contacts')
    .findOneAndUpdate(
      { _id, userId },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
  if (!result) contactNotFound();
  return result;
}

export async function deleteContact(id: string, userId: string): Promise<void> {
  const _id = parseContactId(id);
  const db = getDatabase();
  const existing = await db.collection('contacts').findOne({ _id, userId });
  if (!existing) contactNotFound();
  await Promise.all([
    db.collection('contacts').deleteOne({ _id, userId }),
    db.collection('notes').updateMany({ contactId: _id, userId }, { $set: { contactId: null } }),
  ]);
}

export async function linkContactToApplication(
  applicationId: string,
  contactId: string,
  userId: string,
) {
  const applicationObjectId = parseApplicationId(applicationId);
  const contactObjectId = parseContactId(contactId);
  const db = getDatabase();
  const application = await db
    .collection('applications')
    .findOne({ _id: applicationObjectId, userId });
  if (!application) applicationNotFound();

  const result = await db.collection('contacts').findOneAndUpdate(
    { _id: contactObjectId, userId },
    {
      $addToSet: { applicationIds: applicationObjectId },
      $set: { updatedAt: new Date() },
    },
    { returnDocument: 'after' },
  );
  if (!result) contactNotFound();
  return result;
}

export async function unlinkContactFromApplication(
  applicationId: string,
  contactId: string,
  userId: string,
) {
  const contactObjectId = parseContactId(contactId);
  const applicationObjectId = parseApplicationId(applicationId);
  const db = getDatabase();
  const existing = await db.collection('contacts').findOne({ _id: contactObjectId, userId });
  if (!existing) contactNotFound();
  const applicationIds = Array.isArray(existing.applicationIds)
    ? existing.applicationIds.filter(
        (id: unknown) => !(id instanceof ObjectId) || !id.equals(applicationObjectId),
      )
    : [];
  await db
    .collection('contacts')
    .updateOne(
      { _id: contactObjectId, userId },
      { $set: { applicationIds, updatedAt: new Date() } },
    );
  return db.collection('contacts').findOne({ _id: contactObjectId, userId });
}
