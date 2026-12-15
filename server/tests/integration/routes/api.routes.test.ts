import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import request from 'supertest';
import { getDatabase } from '../../../src/database/index.ts';
import routes from '../../../src/routes/index.ts';
import { createApiTestApp } from '../../helpers/http.ts';
import {
  closeInMemoryMongo,
  createInMemoryMongo,
  type InMemoryMongo,
} from '../../helpers/mongo.ts';

vi.mock('../../../src/auth.ts', () => ({
  requireAuth: (req: Request, res: Response, next: NextFunction) => {
    const authenticatedUserId = req.get('x-test-user');
    if (!authenticatedUserId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    Reflect.set(req, 'auth', { user: { id: authenticatedUserId } });
    next();
  },
}));

vi.mock('../../../src/database/index.ts', () => ({
  getDatabase: vi.fn(),
}));

const app = createApiTestApp(routes);
const userId = 'user-1';
const otherUserId = 'user-2';
let mongo: InMemoryMongo | undefined;

function objectValue(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError('Expected a JSON object');
  }
  return value as Record<string, unknown>;
}

function arrayValue(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new TypeError('Expected a JSON array');
  return value;
}

function responseData(response: { body: unknown }): unknown {
  return objectValue(response.body).data;
}

function db(): InMemoryMongo['database'] {
  if (!mongo) throw new Error('Test database has not been initialized');
  return mongo.database;
}

async function insertApplication(overrides: Record<string, unknown> = {}): Promise<ObjectId> {
  const now = new Date();
  const result = await db()
    .collection('applications')
    .insertOne({
      userId,
      company: 'Acme',
      jobTitle: 'Engineer',
      status: 'applied',
      createdAt: now,
      updatedAt: now,
      ...overrides,
    });
  return result.insertedId;
}

async function insertContact(overrides: Record<string, unknown> = {}): Promise<ObjectId> {
  const now = new Date();
  const result = await db()
    .collection('contacts')
    .insertOne({
      userId,
      name: 'Jordan Lee',
      company: 'Acme',
      applicationIds: [],
      createdAt: now,
      updatedAt: now,
      ...overrides,
    });
  return result.insertedId;
}

async function insertResume(overrides: Record<string, unknown> = {}): Promise<ObjectId> {
  const now = new Date();
  const result = await db()
    .collection('resumes')
    .insertOne({
      userId,
      name: 'Software Engineer',
      version: 'v1',
      fileUrl: null,
      notes: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    });
  return result.insertedId;
}

async function insertEvent(
  applicationId: ObjectId,
  overrides: Record<string, unknown> = {},
): Promise<ObjectId> {
  const now = new Date();
  const result = await db()
    .collection('events')
    .insertOne({
      userId,
      applicationId,
      type: 'interview',
      title: 'Technical interview',
      startsAt: now,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    });
  return result.insertedId;
}

async function insertNote(
  applicationId: ObjectId,
  overrides: Record<string, unknown> = {},
): Promise<ObjectId> {
  const now = new Date();
  const result = await db()
    .collection('notes')
    .insertOne({
      userId,
      applicationId,
      body: 'Follow up with the recruiter',
      noteType: 'general',
      contactId: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    });
  return result.insertedId;
}

beforeAll(async () => {
  mongo = await createInMemoryMongo('jobtrack-api-route-tests');
  vi.mocked(getDatabase).mockReturnValue(mongo.database);
}, 120_000);

afterAll(async () => {
  if (mongo) await closeInMemoryMongo(mongo);
});

beforeEach(async () => {
  await db().dropDatabase();
});

describe('API root and authentication', () => {
  it('serves the API root without authentication', async () => {
    await request(app).get('/api/v1/').expect(200, { title: 'API V1' });
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    await request(app).get('/api/v1/applications').expect(401, { error: 'Unauthorized' });
  });
});

describe('application routes', () => {
  it('lists only the authenticated user applications with filters and pagination', async () => {
    await insertApplication({ company: 'Acme North' });
    await insertApplication({ company: 'Acme South' });
    await insertApplication({ company: 'Orbit', status: 'wishlist' });
    await insertApplication({ userId: otherUserId, company: 'Acme Private' });

    const response = await request(app)
      .get('/api/v1/applications?status=applied&page=1&limit=1&sort=company')
      .set('x-test-user', userId)
      .expect(200);

    const body = objectValue(response.body);
    expect(body).toMatchObject({
      data: [{ company: 'Acme North', userId }],
      pagination: { page: 1, limit: 1, total: 2, pages: 2 },
    });
  });

  it('creates an application and rejects invalid create data', async () => {
    await request(app)
      .post('/api/v1/applications')
      .set('x-test-user', userId)
      .send({ company: 'Acme', jobTitle: 'Engineer' })
      .expect(201)
      .expect((response) =>
        expect(objectValue(response.body)).toMatchObject({
          data: { company: 'Acme', jobTitle: 'Engineer', userId, status: 'wishlist' },
        }),
      );

    await request(app)
      .post('/api/v1/applications')
      .set('x-test-user', userId)
      .send({ jobTitle: 'Engineer' })
      .expect(400);
  });

  it('gets application details and prevents access to another user application', async () => {
    const applicationId = await insertApplication();
    const noteId = await insertNote(applicationId);
    await insertEvent(applicationId);

    await request(app)
      .get(`/api/v1/applications/${applicationId.toString()}`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        const data = objectValue(responseData(response));
        const related = objectValue(data.related);
        const notes = arrayValue(related.notes);
        expect(data._id).toBe(applicationId.toString());
        expect(arrayValue(related.events)).toHaveLength(1);
        expect(objectValue(notes[0])._id).toBe(noteId.toString());
      });

    const privateApplicationId = await insertApplication({ userId: otherUserId });
    await request(app)
      .get(`/api/v1/applications/${privateApplicationId.toString()}`)
      .set('x-test-user', userId)
      .expect(404);
  });

  it('updates applications and their status through both patch routes', async () => {
    const applicationId = await insertApplication();

    await request(app)
      .patch(`/api/v1/applications/${applicationId.toString()}`)
      .set('x-test-user', userId)
      .send({ nextAction: 'Prepare interview', status: 'interviewing' })
      .expect(200)
      .expect((response) =>
        expect(objectValue(responseData(response))).toMatchObject({
          _id: applicationId.toString(),
          nextAction: 'Prepare interview',
          status: 'interviewing',
        }),
      );

    await request(app)
      .patch(`/api/v1/applications/${applicationId.toString()}/status`)
      .set('x-test-user', userId)
      .send({ status: 'offer' })
      .expect(200)
      .expect((response) => expect(objectValue(responseData(response)).status).toBe('offer'));

    await request(app)
      .patch(`/api/v1/applications/${applicationId.toString()}/status`)
      .set('x-test-user', userId)
      .send({ status: 'invalid' })
      .expect(400);
  });

  it('deletes an application and its related records', async () => {
    const applicationId = await insertApplication();
    await insertEvent(applicationId);
    await insertNote(applicationId);

    await request(app)
      .delete(`/api/v1/applications/${applicationId.toString()}`)
      .set('x-test-user', userId)
      .expect(204);

    await expect(
      db().collection('applications').findOne({ _id: applicationId }),
    ).resolves.toBeNull();
    await expect(db().collection('events').countDocuments({ applicationId })).resolves.toBe(0);
    await expect(db().collection('notes').countDocuments({ applicationId })).resolves.toBe(0);
  });
});

describe('contact routes', () => {
  it('sets, clears, and validates the last contacted date', async () => {
    const contactId = await insertContact();
    const route = `/api/v1/contacts/${contactId.toString()}`;
    const contactedAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    await request(app)
      .patch(route)
      .set('x-test-user', userId)
      .send({ lastContactedAt: contactedAt })
      .expect(200);
    const saved = await db().collection('contacts').findOne({ _id: contactId });
    expect(saved?.lastContactedAt).toBeInstanceOf(Date);
    expect((saved?.lastContactedAt as Date).toISOString()).toBe(contactedAt);

    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await request(app)
      .patch(route)
      .set('x-test-user', userId)
      .send({ lastContactedAt: nextWeek })
      .expect(400);
    await request(app)
      .patch(route)
      .set('x-test-user', userId)
      .send({ lastContactedAt: 'not a date' })
      .expect(400);

    await request(app)
      .patch(route)
      .set('x-test-user', userId)
      .send({ lastContactedAt: null })
      .expect(200);
    const cleared = await db().collection('contacts').findOne({ _id: contactId });
    expect(cleared?.lastContactedAt).toBeNull();
  });

  it('lists contacts with search and user scoping', async () => {
    await insertContact({ name: 'Jordan Lee' });
    await insertContact({ name: 'Morgan Smith' });
    await insertContact({ userId: otherUserId, name: 'Jordan Private' });

    await request(app)
      .get('/api/v1/contacts?search=Jordan')
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        const contacts = arrayValue(responseData(response));
        expect(contacts).toHaveLength(1);
        expect(objectValue(contacts[0]).name).toBe('Jordan Lee');
      });
  });

  it('creates contacts with application links and validates the input', async () => {
    const applicationId = await insertApplication();

    await request(app)
      .post('/api/v1/contacts')
      .set('x-test-user', userId)
      .send({ name: 'Taylor Kim', applicationIds: [applicationId.toString()] })
      .expect(201)
      .expect((response) =>
        expect(objectValue(responseData(response))).toMatchObject({ name: 'Taylor Kim', userId }),
      );

    await request(app)
      .post('/api/v1/contacts')
      .set('x-test-user', userId)
      .send({ name: '' })
      .expect(400);

    await request(app)
      .post('/api/v1/contacts')
      .set('x-test-user', userId)
      .send({ name: 'Private link', applicationIds: [new ObjectId().toString()] })
      .expect(404);
  });

  it('gets contact details with linked applications and notes', async () => {
    const applicationId = await insertApplication();
    const contactId = await insertContact({
      applicationIds: [applicationId],
    });
    const noteId = await insertNote(applicationId, { contactId });

    await request(app)
      .get(`/api/v1/contacts/${contactId.toString()}`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        const data = objectValue(responseData(response));
        const notes = arrayValue(data.contactNotes);
        expect(arrayValue(data.applications)).toHaveLength(1);
        expect(objectValue(notes[0])._id).toBe(noteId.toString());
      });
  });

  it('updates and deletes contacts while detaching deleted contacts from notes', async () => {
    const contactId = await insertContact();
    await request(app)
      .patch(`/api/v1/contacts/${contactId.toString()}`)
      .set('x-test-user', userId)
      .send({ name: 'Updated Contact' })
      .expect(200)
      .expect((response) =>
        expect(objectValue(responseData(response)).name).toBe('Updated Contact'),
      );

    const applicationId = await insertApplication();
    await db()
      .collection('contacts')
      .updateOne({ _id: contactId }, { $set: { applicationIds: [applicationId] } });
    const noteId = await insertNote(applicationId, { contactId });

    await request(app)
      .delete(`/api/v1/contacts/${contactId.toString()}`)
      .set('x-test-user', userId)
      .expect(204);
    await expect(db().collection('notes').findOne({ _id: noteId })).resolves.toMatchObject({
      contactId: null,
    });
  });

  it('links and unlinks contacts from applications', async () => {
    const applicationId = await insertApplication();
    const contactId = await insertContact();

    await request(app)
      .put(`/api/v1/applications/${applicationId.toString()}/contacts/${contactId.toString()}`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) =>
        expect(arrayValue(objectValue(responseData(response)).applicationIds)).toContain(
          applicationId.toString(),
        ),
      );

    await request(app)
      .delete(`/api/v1/applications/${applicationId.toString()}/contacts/${contactId.toString()}`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) =>
        expect(arrayValue(objectValue(responseData(response)).applicationIds)).toHaveLength(0),
      );
  });
});

describe('event routes', () => {
  it('lists events with type, application, and date filters', async () => {
    const applicationId = await insertApplication();
    const startsAt = new Date('2026-01-15T12:00:00.000Z');
    await insertEvent(applicationId, { startsAt, type: 'interview' });
    await insertEvent(applicationId, {
      startsAt: new Date('2026-02-15T12:00:00.000Z'),
      type: 'other',
    });
    await insertEvent(applicationId, { userId: otherUserId, startsAt, type: 'interview' });

    await request(app)
      .get(
        `/api/v1/events?type=interview&applicationId=${applicationId.toString()}&from=2026-01-01&to=2026-01-31`,
      )
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        const events = arrayValue(responseData(response));
        expect(events).toHaveLength(1);
        expect(objectValue(events[0]).type).toBe('interview');
      });
  });

  it('creates events only for owned applications and validates required fields', async () => {
    const applicationId = await insertApplication();

    await request(app)
      .post(`/api/v1/applications/${applicationId.toString()}/events`)
      .set('x-test-user', userId)
      .send({ type: 'interview', title: 'Onsite', startsAt: '2026-02-01T10:00:00.000Z' })
      .expect(201)
      .expect((response) =>
        expect(objectValue(responseData(response))).toMatchObject({
          applicationId: applicationId.toString(),
          title: 'Onsite',
        }),
      );

    await request(app)
      .post(`/api/v1/applications/${applicationId.toString()}/events`)
      .set('x-test-user', userId)
      .send({ type: 'invalid', title: 'Onsite', startsAt: '2026-02-01T10:00:00.000Z' })
      .expect(400);
  });

  it('gets, updates, and deletes events while validating event ownership and dates', async () => {
    const applicationId = await insertApplication();
    const eventId = await insertEvent(applicationId);

    await request(app)
      .get(`/api/v1/events/${eventId.toString()}`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) =>
        expect(objectValue(responseData(response))._id).toBe(eventId.toString()),
      );

    await request(app)
      .patch(`/api/v1/events/${eventId.toString()}`)
      .set('x-test-user', userId)
      .send({ title: 'Rescheduled', startsAt: '2026-02-01T10:00:00.000Z' })
      .expect(200)
      .expect((response) => expect(objectValue(responseData(response)).title).toBe('Rescheduled'));

    await request(app)
      .patch(`/api/v1/events/${eventId.toString()}`)
      .set('x-test-user', userId)
      .send({ startsAt: '2026-02-02T10:00:00.000Z', endsAt: '2026-02-01T10:00:00.000Z' })
      .expect(400);

    await request(app)
      .delete(`/api/v1/events/${eventId.toString()}`)
      .set('x-test-user', userId)
      .expect(204);
  });
});

describe('note and activity routes', () => {
  it('lists and creates notes for owned applications', async () => {
    const applicationId = await insertApplication();
    await insertNote(applicationId);

    await request(app)
      .get(`/api/v1/applications/${applicationId.toString()}/notes`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => expect(arrayValue(responseData(response))).toHaveLength(1));

    await request(app)
      .post(`/api/v1/applications/${applicationId.toString()}/notes`)
      .set('x-test-user', userId)
      .send({ body: 'Second note', noteType: 'general' })
      .expect(201)
      .expect((response) =>
        expect(objectValue(responseData(response))).toMatchObject({
          body: 'Second note',
          applicationId: applicationId.toString(),
        }),
      );

    await request(app)
      .post(`/api/v1/applications/${applicationId.toString()}/notes`)
      .set('x-test-user', userId)
      .send({ body: '' })
      .expect(400);
  });

  it('updates and deletes notes and returns merged activity in descending time order', async () => {
    const applicationId = await insertApplication();
    const older = new Date('2026-01-01T12:00:00.000Z');
    const newer = new Date('2026-01-02T12:00:00.000Z');
    const noteId = await insertNote(applicationId, { createdAt: older });
    await insertEvent(applicationId, { createdAt: newer });

    await request(app)
      .patch(`/api/v1/notes/${noteId.toString()}`)
      .set('x-test-user', userId)
      .send({ body: 'Edited note' })
      .expect(200)
      .expect((response) => expect(objectValue(responseData(response)).body).toBe('Edited note'));

    await request(app)
      .get(`/api/v1/applications/${applicationId.toString()}/activity`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        const activity = arrayValue(responseData(response));
        expect(activity).toHaveLength(2);
        expect(objectValue(activity[0]).type).toBe('event');
        expect(objectValue(activity[1]).type).toBe('note');
      });

    await request(app)
      .delete(`/api/v1/notes/${noteId.toString()}`)
      .set('x-test-user', userId)
      .expect(204);
  });
});

describe('resume routes', () => {
  it('creates resumes, rejects duplicate versions, and lists application usage', async () => {
    const createResponse = await request(app)
      .post('/api/v1/resumes')
      .set('x-test-user', userId)
      .send({ name: 'Backend', version: 'v1' })
      .expect(201);
    expect(objectValue(createResponse.body)).toMatchObject({
      data: { name: 'Backend', version: 'v1', userId },
    });

    await request(app)
      .post('/api/v1/resumes')
      .set('x-test-user', userId)
      .send({ name: 'Backend', version: 'v1' })
      .expect(409);

    const resumeId = await insertResume({ name: 'Backend', version: 'v2' });
    await insertApplication({ resumeId });

    await request(app)
      .get('/api/v1/resumes')
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        const resumes = arrayValue(responseData(response));
        const resume = resumes.map(objectValue).find((item) => item._id === resumeId.toString());
        expect(resume?.applicationCount).toBe(1);
      });
  });

  it('gets, updates, and deletes resumes while preventing deletion when in use', async () => {
    const resumeId = await insertResume();
    const applicationId = await insertApplication({ resumeId });

    await request(app)
      .get(`/api/v1/resumes/${resumeId.toString()}`)
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) =>
        expect(arrayValue(objectValue(responseData(response)).applications)).toHaveLength(1),
      );

    await request(app)
      .patch(`/api/v1/resumes/${resumeId.toString()}`)
      .set('x-test-user', userId)
      .send({ version: 'v2' })
      .expect(200)
      .expect((response) => expect(objectValue(responseData(response)).version).toBe('v2'));

    await request(app)
      .delete(`/api/v1/resumes/${resumeId.toString()}`)
      .set('x-test-user', userId)
      .expect(409);

    await db()
      .collection('applications')
      .updateOne({ _id: applicationId }, { $unset: { resumeId: '' } });
    await request(app)
      .delete(`/api/v1/resumes/${resumeId.toString()}`)
      .set('x-test-user', userId)
      .expect(204);
  });

  it('uploads, downloads, replaces, and removes a resume file', async () => {
    const resumeId = await insertResume();
    const fileRoute = `/api/v1/resumes/${resumeId.toString()}/file`;
    const pdf = Buffer.from('%PDF-1.4 first resume');

    await request(app)
      .put(fileRoute)
      .set('x-test-user', userId)
      .attach('file', pdf, { filename: 'Resume_2026C.pdf', contentType: 'application/pdf' })
      .expect(200)
      .expect((response) =>
        expect(objectValue(responseData(response))).toMatchObject({
          fileName: 'Resume_2026C.pdf',
          fileType: 'application/pdf',
          fileSize: pdf.length,
        }),
      );

    await request(app)
      .get(fileRoute)
      .set('x-test-user', userId)
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200)
      .expect('Content-Type', 'application/pdf')
      .expect((response) => expect(Buffer.from(response.body as Buffer).equals(pdf)).toBe(true));

    await request(app).get(fileRoute).set('x-test-user', otherUserId).expect(404);

    await request(app)
      .put(fileRoute)
      .set('x-test-user', userId)
      .attach('file', Buffer.from('not a resume'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(400);

    await request(app)
      .put(fileRoute)
      .set('x-test-user', userId)
      .attach('file', Buffer.from('%PDF-1.4 second resume'), {
        filename: 'Resume_2026D.pdf',
        contentType: 'application/pdf',
      })
      .expect(200);
    expect(await db().collection('resumeFiles.files').countDocuments()).toBe(1);

    await request(app).delete(fileRoute).set('x-test-user', userId).expect(200);
    expect(await db().collection('resumeFiles.files').countDocuments()).toBe(0);
    await request(app).get(fileRoute).set('x-test-user', userId).expect(404);
  });

  it('deletes the stored file when its resume is deleted', async () => {
    const resumeId = await insertResume();
    await request(app)
      .put(`/api/v1/resumes/${resumeId.toString()}/file`)
      .set('x-test-user', userId)
      .attach('file', Buffer.from('%PDF-1.4'), {
        filename: 'cv.pdf',
        contentType: 'application/pdf',
      })
      .expect(200);

    await request(app)
      .delete(`/api/v1/resumes/${resumeId.toString()}`)
      .set('x-test-user', userId)
      .expect(204);
    expect(await db().collection('resumeFiles.files').countDocuments()).toBe(0);
  });
});

describe('dashboard routes', () => {
  it('summarizes user-specific counts, upcoming events, overdue actions, and activity', async () => {
    const applicationId = await insertApplication({
      status: 'interviewing',
      nextActionAt: new Date(Date.now() - 60_000),
    });
    await insertApplication({ status: 'wishlist' });
    await insertApplication({ userId: otherUserId, status: 'offer' });
    await insertEvent(applicationId, { startsAt: new Date(Date.now() + 60_000) });
    await insertNote(applicationId);

    await request(app)
      .get('/api/v1/dashboard/summary')
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        const data = objectValue(responseData(response));
        expect(data.activeCount).toBe(2);
        expect(data.countsByStatus).toMatchObject({
          wishlist: 1,
          interviewing: 1,
          offer: 0,
        });
        expect(arrayValue(data.upcomingEvents)).toHaveLength(1);
        expect(arrayValue(data.overdueActions)).toHaveLength(1);
        expect(arrayValue(data.recentActivity)).toHaveLength(2);
      });
  });

  it('returns analytics based only on the current user applications', async () => {
    await insertApplication({ status: 'interviewing' });
    await insertApplication({ status: 'offer' });
    await insertApplication({ userId: otherUserId, status: 'offer' });

    await request(app)
      .get('/api/v1/dashboard/analytics')
      .set('x-test-user', userId)
      .expect(200)
      .expect((response) => {
        expect(objectValue(responseData(response))).toMatchObject({
          total: 2,
          responseRate: 100,
          interviewRate: 50,
          offerRate: 50,
        });
      });
  });
});

describe('route error serialization', () => {
  it('serializes service errors through the Express error handler', async () => {
    const applicationId = await insertApplication();
    await request(app)
      .patch(`/api/v1/applications/${applicationId.toString()}`)
      .set('x-test-user', userId)
      .send({ status: 'invalid' })
      .expect(400)
      .expect((response) => {
        const body = objectValue(response.body);
        expect(body).toMatchObject({ code: 'ERR_VALID' });
        expect(body.error).toEqual(expect.any(String));
      });
  });
});
