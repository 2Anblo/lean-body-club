// Usage: npm run seed            (seed only if the database is empty)
//        npm run seed -- --reset (delete everything and seed again)
import { connectDb, disconnectDb } from '../src/db.js';
import { resetAndSeed, seedIfEmpty } from '../src/seed.js';

const reset = process.argv.includes('--reset');
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI (in server/.env) to seed a real database.');
  process.exit(1);
}
await connectDb();
if (reset) {
  await resetAndSeed();
  console.log('Database reset and seeded.');
} else {
  console.log((await seedIfEmpty()) ? 'Seeded demo data.' : 'Database already has data; nothing to do. Use --reset to start over.');
}
await disconnectDb();
