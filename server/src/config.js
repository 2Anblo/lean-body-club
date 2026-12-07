import 'dotenv/config';

function list(value, fallback) {
  const raw = value ?? fallback;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGODB_URI?.trim() || '',
  corsOrigins: list(process.env.CORS_ORIGINS, 'http://localhost:5173,https://2anblo.github.io'),
  sessionDays: Number(process.env.SESSION_DAYS) || 30,
  seedOnStart: (process.env.SEED_ON_START ?? 'true') === 'true',
  /** Weeks run Monday 00:00 to Sunday 23:59 in this time zone (docs/api.md). */
  timeZone: 'America/Chicago',
};
