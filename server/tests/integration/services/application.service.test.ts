import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../../../src/database/index.ts';
import {
  validateCreateApplicationBody,
  validateUpdateApplicationBody,
} from '../../../src/models/application.schema.ts';
import {
  createApplication,
  deleteApplication,
  getApplicationById,
  getApplicationsByUserId,
  updateApplication,
} from '../../../src/services/application.service.ts';
import {
  closeInMemoryMongo,
  createInMemoryMongo,
  type InMemoryMongo,
} from '../../helpers/mongo.ts';

vi.mock('../../../src/database/index.ts', () => ({
  getDatabase: vi.fn(),
}));

let mongo: InMemoryMongo | undefined;

const userId = 'user-1';
const otherUserId = 'user-2';

function database(): InMemoryMongo['database'] {
  if (!mongo) throw new Error('Test database has not been initialized');
  return mongo.database;
}

async function insertApplication(
  overrides: Partial<{
    userId: string;
    company: string;
    jobTitle: string;
    status: string;
    resumeId: ObjectId;
  }> = {},
): Promise<ObjectId> {
  const now = new Date();
  const result = await database()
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

beforeAll(async () => {
  mongo = await createInMemoryMongo('jobtrack-application-service-tests');
  vi.mocked(getDatabase).mockReturnValue(database());
}, 120_000);

afterAll(async () => {
  if (mongo) await closeInMemoryMongo(mongo);
});

beforeEach(async () => {
  await database().dropDatabase();
  vi.mocked(getDatabase).mockReturnValue(database());
});

describe('application service', () => {
  it('creates an application with defaults and normalized tags', async () => {
    const application = await createApplication(
      validateCreateApplicationBody({
        company: '  Acme  ',
        jobTitle: 'Engineer',
        tags: ['typescript', 'typescript', ' ', 'backend'],
      }),
      userId,
    );

    expect(application).toMatchObject({
      company: 'Acme',
      jobTitle: 'Engineer',
      userId,
      status: 'wishlist',
      priority: 'medium',
      tags: ['typescript', 'backend'],
    });
    expect(application._id).toBeInstanceOf(ObjectId);
    await expect(
      database().collection('applications').findOne({ _id: application._id }),
    ).resolves.toMatchObject({ userId, company: 'Acme' });
  });

  it('rejects invalid create data and unknown fields', () => {
    expect(() => validateCreateApplicationBody({ jobTitle: 'Engineer' })).toThrow();
    expect(() =>
      validateCreateApplicationBody({
        company: 'Acme',
        jobTitle: 'Engineer',
        unexpected: true,
      }),
    ).toThrow();
  });

  it('requires a referenced resume to belong to the same user', async () => {
    const resumeResult = await database()
      .collection('resumes')
      .insertOne({ userId: otherUserId, filename: 'resume.pdf' });

    await expect(
      createApplication(
        validateCreateApplicationBody({
          company: 'Acme',
          jobTitle: 'Engineer',
          resumeId: resumeResult.insertedId.toString(),
        }),
        userId,
      ),
    ).rejects.toMatchObject({ statusCode: 404, code: 'ERR_NF' });
  });

  it('filters, paginates, and escapes search input while scoping results to the user', async () => {
    await insertApplication({ company: 'Acme. North' });
    await insertApplication({ company: 'Acme. South' });
    await insertApplication({ company: 'AcmeX North' });
    await insertApplication({ userId: otherUserId, company: 'Acme. Private' });

    const result = await getApplicationsByUserId(userId, {
      status: 'applied',
      search: 'Acme.',
      page: '1',
      limit: '1',
      sort: 'company',
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.company).toBe('Acme. North');
    expect(result.pagination).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
  });

  it('rejects invalid list filters and pagination values', async () => {
    await expect(getApplicationsByUserId(userId, { status: 'unknown' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'ERR_VALID',
    });
    await expect(getApplicationsByUserId(userId, { page: '0' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'ERR_VALID',
    });
  });

  it('returns an application with its related records and resume', async () => {
    const resumeResult = await database()
      .collection('resumes')
      .insertOne({ userId, filename: 'resume.pdf' });
    const applicationId = await insertApplication({ resumeId: resumeResult.insertedId });
    const now = new Date();
    await database().collection('events').insertOne({
      userId,
      applicationId,
      title: 'Interview',
      startsAt: now,
    });
    await database().collection('notes').insertOne({
      userId,
      applicationId,
      body: 'Prepare examples',
      createdAt: now,
    });

    const application = await getApplicationById(applicationId.toString(), userId);

    expect(application.resume).toMatchObject({
      _id: resumeResult.insertedId,
      filename: 'resume.pdf',
    });
    expect(application.related.events).toHaveLength(1);
    expect(application.related.notes).toHaveLength(1);
  });

  it('does not return applications owned by another user', async () => {
    const applicationId = await insertApplication({ userId: otherUserId });

    await expect(getApplicationById(applicationId.toString(), userId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'ERR_NF',
    });
    await expect(getApplicationById('invalid-id', userId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'ERR_NF',
    });
  });

  it('updates only validated fields for the owning user', async () => {
    const applicationId = await insertApplication();

    const updated = await updateApplication(
      applicationId.toString(),
      validateUpdateApplicationBody({ status: 'interviewing', nextAction: 'Schedule interview' }),
      userId,
    );

    expect(updated).toMatchObject({
      _id: applicationId,
      userId,
      status: 'interviewing',
      nextAction: 'Schedule interview',
    });
    expect(() => validateUpdateApplicationBody({ unsupported: true })).toThrow();
    await expect(
      updateApplication(
        applicationId.toString(),
        validateUpdateApplicationBody({ status: 'offer' }),
        otherUserId,
      ),
    ).rejects.toMatchObject({ statusCode: 404, code: 'ERR_NF' });
  });

  it('deletes an application and its related records without affecting another user', async () => {
    const applicationId = await insertApplication();
    const otherApplicationId = await insertApplication({ userId: otherUserId });
    await database().collection('events').insertOne({ userId, applicationId, title: 'Interview' });
    await database().collection('notes').insertOne({ userId, applicationId, body: 'Follow up' });
    const { insertedId: contactId } = await database()
      .collection('contacts')
      .insertOne({ userId, name: 'Sam Lee', applicationIds: [applicationId, otherApplicationId] });

    await deleteApplication(applicationId.toString(), userId);

    await expect(
      database().collection('applications').findOne({ _id: applicationId }),
    ).resolves.toBeNull();
    await expect(database().collection('events').countDocuments({ applicationId })).resolves.toBe(
      0,
    );
    await expect(database().collection('notes').countDocuments({ applicationId })).resolves.toBe(0);
    await expect(
      database().collection('applications').findOne({ _id: otherApplicationId }),
    ).resolves.toMatchObject({ userId: otherUserId });
    // The contact is kept, with only the deleted application unlinked.
    await expect(
      database().collection('contacts').findOne({ _id: contactId }),
    ).resolves.toMatchObject({ name: 'Sam Lee', applicationIds: [otherApplicationId] });
    await expect(deleteApplication(applicationId.toString(), userId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'ERR_NF',
    });
  });
});
