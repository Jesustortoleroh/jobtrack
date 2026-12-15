import { initializeDatabase, getDatabase, closeDatabase } from './index.ts';
import { MongoServerError, type Db, type Document } from 'mongodb';

function ignoreExistingCollection(error: unknown): void {
  if (!(error instanceof MongoServerError) || error.codeName !== 'NamespaceExists') {
    throw error;
  }
}

async function ensureCollectionValidator(
  db: Db,
  collectionName: string,
  validator: Document,
): Promise<void> {
  try {
    await db.createCollection(collectionName, {
      validator,
      validationLevel: 'strict',
      validationAction: 'error',
    });
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.codeName !== 'NamespaceExists') {
      throw error;
    }

    await db.command({
      collMod: collectionName,
      validator,
      validationLevel: 'strict',
      validationAction: 'error',
    });
  }
}

async function initCollections() {
  try {
    // Initialize connection using the existing logic in index.ts
    await initializeDatabase();
    const db = getDatabase();

    console.log('Creating application-specific collections and indexes...');

    // --- APPLICATIONS ---
    await db
      .createCollection('applications', {
        validator: {
          $jsonSchema: {
            bsonType: 'object',
            required: [
              'userId',
              'company',
              'jobTitle',
              'status',
              'priority',
              'createdAt',
              'updatedAt',
            ],
            properties: {
              // Note: Better-Auth uses string IDs for users, not ObjectIds
              userId: { bsonType: 'string' },
              company: { bsonType: 'string', maxLength: 150 },
              jobTitle: { bsonType: 'string', maxLength: 150 },
              status: { enum: ['wishlist', 'applied', 'interviewing', 'offer', 'closed'] },
              priority: { enum: ['low', 'medium', 'high'] },
              createdAt: { bsonType: 'date' },
              updatedAt: { bsonType: 'date' },
            },
          },
        },
      })
      .catch(ignoreExistingCollection);

    await db.collection('applications').createIndex({ userId: 1, status: 1, updatedAt: -1 });
    await db.collection('applications').createIndex({ userId: 1, nextActionAt: 1 });
    await db.collection('applications').createIndex({ userId: 1, company: 1, jobTitle: 1 });
    console.log('Applications collection and indexes created.');

    // --- RESUMES ---
    await db.createCollection('resumes').catch(ignoreExistingCollection);
    await db
      .collection('resumes')
      .createIndex({ userId: 1, name: 1, version: 1 }, { unique: true });
    console.log('Resumes collection and indexes created.');

    // --- CONTACTS ---
    const contactValidator: Document = {
      $jsonSchema: {
        bsonType: 'object',
        required: ['userId', 'name', 'applicationIds', 'createdAt', 'updatedAt'],
        properties: {
          userId: { bsonType: 'string' },
          name: { bsonType: 'string', minLength: 1, maxLength: 150 },
          company: { bsonType: ['string', 'null'], maxLength: 150 },
          jobTitle: { bsonType: ['string', 'null'], maxLength: 150 },
          email: { bsonType: ['string', 'null'], maxLength: 254 },
          phone: { bsonType: ['string', 'null'], maxLength: 50 },
          linkedInUrl: { bsonType: ['string', 'null'], maxLength: 500 },
          notes: { bsonType: ['string', 'null'], maxLength: 5000 },
          applicationIds: {
            bsonType: 'array',
            items: { bsonType: 'objectId' },
          },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    };
    await ensureCollectionValidator(db, 'contacts', contactValidator);
    console.log('Contacts collection created.');

    // --- EVENTS ---
    const eventValidator: Document = {
      $jsonSchema: {
        bsonType: 'object',
        required: [
          'userId',
          'applicationId',
          'type',
          'title',
          'startsAt',
          'participants',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          userId: { bsonType: 'string' },
          applicationId: { bsonType: 'objectId' },
          type: {
            bsonType: 'string',
            enum: ['phone_screen', 'interview', 'assessment', 'follow_up', 'other'],
          },
          title: { bsonType: 'string', minLength: 1, maxLength: 150 },
          startsAt: { bsonType: 'date' },
          endsAt: { bsonType: ['date', 'null'] },
          location: { bsonType: ['string', 'null'], maxLength: 200 },
          meetingUrl: { bsonType: ['string', 'null'], maxLength: 500 },
          participants: {
            bsonType: 'array',
            items: { bsonType: 'string' },
          },
          notes: { bsonType: ['string', 'null'], maxLength: 5000 },
          outcome: { bsonType: ['string', 'null'], maxLength: 500 },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    };
    await ensureCollectionValidator(db, 'events', eventValidator);
    await db.collection('events').createIndex({ userId: 1, startsAt: 1 });
    console.log('Events collection and indexes created.');

    // --- NOTES ---
    await db.createCollection('notes').catch(ignoreExistingCollection);
    await db.collection('notes').createIndex({ applicationId: 1, createdAt: 1 });
    console.log('Notes collection and indexes created.');

    console.log('All application collections and indexes successfully initialized!');
  } catch (error) {
    console.error('Error initializing database:', error);
  } finally {
    // Close the database connection gracefully
    await closeDatabase();
  }
}

await initCollections();
