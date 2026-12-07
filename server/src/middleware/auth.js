import { unauthorized } from '../lib/errors.js';
import { bearerToken, hashToken } from '../lib/sessions.js';
import { Session, User } from '../models/index.js';

/** Require `Authorization: Bearer <token>`; sets req.user (a User document) and req.token. */
export async function requireAuth(req, _res, next) {
  const token = bearerToken(req);
  if (!token) throw unauthorized('Please sign in to continue.');
  const session = await Session.findOne({ tokenHash: hashToken(token) }).lean();
  // The TTL monitor runs about once a minute, so check expiry here too.
  if (!session || session.expiresAt <= new Date()) throw unauthorized();
  const user = await User.findById(session.userId);
  if (!user) throw unauthorized();
  req.user = user;
  req.token = token;
  next();
}
