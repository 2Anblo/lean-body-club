import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { seedIfEmpty } from './seed.js';

await connectDb();
if (config.seedOnStart) {
  const seeded = await seedIfEmpty();
  if (seeded) console.log('Seeded demo data. Demo account: zhanboc2@illinois.edu / password123');
}

const server = createApp().listen(config.port, () => {
  console.log(`Lean Body Club API on http://localhost:${config.port}/api`);
});

async function shutdown() {
  server.close();
  await disconnectDb();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
