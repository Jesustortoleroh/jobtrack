import { Router, type Request } from 'express';
import { ObjectId } from 'mongodb';
import { requireAuth } from '../auth.ts';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';

const router: Router = Router();

function objectIdArray(value: unknown): ObjectId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id: unknown): id is ObjectId => id instanceof ObjectId);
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

function validateContactBody(body: unknown, partial = false): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new CustomError({
      message: 'Request body must be a JSON object',
      statusCode: 400,
      code: 'ERR_VALID',
    });
  const input = body as Record<string, unknown>;
  const update: Record<string, unknown> = {};
  if ('name' in input) {
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 150)
      throw new CustomError({
        message: 'name is required and must be 150 characters or fewer',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    update.name = input.name.trim();
  } else if (!partial)
    throw new CustomError({ message: 'name is required', statusCode: 400, code: 'ERR_VALID' });

  for (const [key, max] of [
    ['company', 150],
    ['jobTitle', 150],
    ['email', 254],
    ['phone', 50],
    ['linkedInUrl', 500],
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
  if ('applicationIds' in input) {
    if (!Array.isArray(input.applicationIds))
      throw new CustomError({
        message: 'applicationIds must be an array',
        statusCode: 400,
        code: 'ERR_VALID',
      });
    const ids: ObjectId[] = [];
    for (const id of input.applicationIds) {
      if (typeof id !== 'string' || !ObjectId.isValid(id))
        throw new CustomError({
          message: 'applicationIds contains an invalid ID',
          statusCode: 400,
          code: 'ERR_VALID',
        });
      ids.push(new ObjectId(id));
    }
    update.applicationIds = ids;
  } else if (!partial) update.applicationIds = [];
  return update;
}

async function validateApplicationIds(req: Request, ids: unknown) {
  if (!Array.isArray(ids)) return;
  for (const id of ids) {
    if (!(id instanceof ObjectId)) continue;
    const application = await getDatabase()
      .collection('applications')
      .findOne({ _id: id, userId: userId(req) });
    if (!application)
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
  }
}

router.use(requireAuth);

router.get('/contacts', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = { userId: userId(req) };
    if (req.query.search !== undefined) {
      if (typeof req.query.search !== 'string')
        throw new CustomError({
          message: 'search must be a string',
          statusCode: 400,
          code: 'ERR_VALID',
        });
      const search = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }
    const contacts = await getDatabase()
      .collection('contacts')
      .find(filter)
      .sort({ name: 1 })
      .toArray();
    res.json({ data: contacts });
  } catch (error) {
    next(error);
  }
});

router.post('/contacts', async (req, res, next) => {
  try {
    const update = validateContactBody(req.body);
    await validateApplicationIds(req, update.applicationIds);
    const now = new Date();
    const document = { ...update, userId: userId(req), createdAt: now, updatedAt: now };
    const result = await getDatabase().collection('contacts').insertOne(document);
    res.status(201).json({ data: { ...document, _id: result.insertedId } });
  } catch (error) {
    next(error);
  }
});

router.get('/contacts/:contactId', async (req, res, next) => {
  try {
    const contactId = routeParam(req, 'contactId');
    if (!ObjectId.isValid(contactId))
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    const contact = await getDatabase()
      .collection('contacts')
      .findOne({ _id: new ObjectId(contactId), userId: userId(req) });
    if (!contact)
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    const applicationIds: unknown = contact.applicationIds;
    const linkedApplicationIds = objectIdArray(applicationIds);
    const applications = linkedApplicationIds.length
      ? await getDatabase()
          .collection('applications')
          .find({ _id: { $in: linkedApplicationIds }, userId: userId(req) })
          .toArray()
      : [];
    const notes = await getDatabase()
      .collection('notes')
      .find({ contactId: new ObjectId(contactId), userId: userId(req) })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ data: { ...contact, applications, contactNotes: notes } });
  } catch (error) {
    next(error);
  }
});

router.patch('/contacts/:contactId', async (req, res, next) => {
  try {
    const contactId = routeParam(req, 'contactId');
    if (!ObjectId.isValid(contactId))
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    const update = validateContactBody(req.body, true);
    await validateApplicationIds(req, update.applicationIds);
    const result = await getDatabase()
      .collection('contacts')
      .findOneAndUpdate(
        { _id: new ObjectId(contactId), userId: userId(req) },
        { $set: { ...update, updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
    if (!result)
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.delete('/contacts/:contactId', async (req, res, next) => {
  try {
    const contactId = routeParam(req, 'contactId');
    if (!ObjectId.isValid(contactId))
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    const _id = new ObjectId(contactId);
    const db = getDatabase();
    const existing = await db.collection('contacts').findOne({ _id, userId: userId(req) });
    if (!existing)
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    await Promise.all([
      db.collection('contacts').deleteOne({ _id, userId: userId(req) }),
      db
        .collection('notes')
        .updateMany({ contactId: _id, userId: userId(req) }, { $set: { contactId: null } }),
    ]);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.put('/applications/:applicationId/contacts/:contactId', async (req, res, next) => {
  try {
    const applicationId = routeParam(req, 'applicationId');
    const contactId = routeParam(req, 'contactId');
    if (!ObjectId.isValid(applicationId) || !ObjectId.isValid(contactId))
      throw new CustomError({
        message: 'Application or contact not found',
        statusCode: 404,
        code: 'ERR_NF',
      });
    const db = getDatabase();
    const application = await db
      .collection('applications')
      .findOne({ _id: new ObjectId(applicationId), userId: userId(req) });
    if (!application)
      throw new CustomError({ message: 'Application not found', statusCode: 404, code: 'ERR_NF' });
    const result = await db.collection('contacts').findOneAndUpdate(
      { _id: new ObjectId(contactId), userId: userId(req) },
      {
        $addToSet: { applicationIds: new ObjectId(applicationId) },
        $set: { updatedAt: new Date() },
      },
      { returnDocument: 'after' },
    );
    if (!result)
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
});

router.delete('/applications/:applicationId/contacts/:contactId', async (req, res, next) => {
  try {
    const applicationId = routeParam(req, 'applicationId');
    const contactId = routeParam(req, 'contactId');
    if (!ObjectId.isValid(applicationId) || !ObjectId.isValid(contactId))
      throw new CustomError({
        message: 'Application or contact not found',
        statusCode: 404,
        code: 'ERR_NF',
      });
    const db = getDatabase();
    const contactIdObject = new ObjectId(contactId);
    const applicationIdObject = new ObjectId(applicationId);
    const existing = await db
      .collection('contacts')
      .findOne({ _id: contactIdObject, userId: userId(req) });
    if (!existing)
      throw new CustomError({ message: 'Contact not found', statusCode: 404, code: 'ERR_NF' });
    const applicationIds = Array.isArray(existing.applicationIds)
      ? existing.applicationIds.filter(
          (id: unknown) => !(id instanceof ObjectId) || !id.equals(applicationIdObject),
        )
      : [];
    await db
      .collection('contacts')
      .updateOne(
        { _id: contactIdObject, userId: userId(req) },
        { $set: { applicationIds, updatedAt: new Date() } },
      );
    const contact = await db
      .collection('contacts')
      .findOne({ _id: contactIdObject, userId: userId(req) });
    res.json({ data: contact });
  } catch (error) {
    next(error);
  }
});

export default router;
