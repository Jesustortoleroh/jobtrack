import { MongoClient, type Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';

export type InMemoryMongo = {
  client: MongoClient;
  database: Db;
  server: MongoMemoryServer;
};

export async function createInMemoryMongo(databaseName: string): Promise<InMemoryMongo> {
  const server = await MongoMemoryServer.create();
  const client = new MongoClient(server.getUri());
  await client.connect();

  return {
    client,
    database: client.db(databaseName),
    server,
  };
}

export async function closeInMemoryMongo(mongo: InMemoryMongo): Promise<void> {
  await mongo.client.close();
  await mongo.server.stop();
}
