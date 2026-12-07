import crypto from 'node:crypto';
import { config } from '../config.js';
import { Session } from '../models/index.js';

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Create a session for the user and return the opaque bearer token (only the hash is stored). */
export async function startSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await Session.create({
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + config.sessionDays * 86_400_000),
  });
  return token;
}

export async function endSession(token) {
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
}

export function bearerToken(req) {
  const header = req.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match ? match[1] : null;
}
