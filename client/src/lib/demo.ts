// Seeded by both the mock (api/mockDb.ts) and the server (server/src/seed.js).
export const DEMO_ACCOUNT = { email: 'zhanboc2@illinois.edu', password: 'password123' };

/** Show "Use the demo account" unless VITE_SHOW_DEMO=false (e.g. a production deploy without seed data). */
export const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO !== 'false';
