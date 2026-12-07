import mongoose from 'mongoose';
import { config } from './config.js';

let memoryServer = null;

/**
 * Connect to MONGODB_URI. In development without one, start a throwaway in-memory
 * MongoDB (devDependency `mongodb-memory-server`) so the API runs with zero setup.
 */
export async function connectDb(uri = config.mongoUri) {
  let target = uri;
  if (!target) {
    if (config.env === 'production') throw new Error('MONGODB_URI is required in production.');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    target = memoryServer.getUri('lean-body-club');
    console.log('No MONGODB_URI set: using an in-memory database (data resets on restart).');
  }
  await mongoose.connect(target);
  await mongoose.connection.syncIndexes();
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
