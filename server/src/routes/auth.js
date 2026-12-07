import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';
import { conflict, HttpError, notFound } from '../lib/errors.js';
import { toUser } from '../lib/serialize.js';
import { endSession, startSession } from '../lib/sessions.js';
import * as v from '../lib/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { User } from '../models/index.js';
import { defaultReminders } from '../lib/constants.js';

const BCRYPT_ROUNDS = 10;
export const router = Router();

// Slow down password guessing: 20 sign-in / sign-up attempts per 10 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => config.env === 'test',
  message: { message: 'Too many attempts. Wait a few minutes and try again.' },
});

router.post('/signup', authLimiter, async (req, res) => {
  const b = v.body(req);
  const name = v.name(b.name);
  const email = v.email(b.email);
  const password = v.newPassword(b.password);
  const weeklyGoal = v.weeklyGoal(b.weeklyGoal);

  const taken = () => conflict('An account with that email already exists. Try signing in instead.');
  if (await User.exists({ email })) throw taken();

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      weeklyGoal,
      reminders: defaultReminders(),
    });
  } catch (err) {
    if (err?.code === 11000) throw taken(); // two sign-ups raced
    throw err;
  }
  const token = await startSession(user._id);
  res.status(201).json({ token, user: toUser(user) });
});

router.post('/login', authLimiter, async (req, res) => {
  const b = v.body(req);
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const password = typeof b.password === 'string' ? b.password : '';
  if (!email || !password) throw new HttpError(400, 'Enter your email and password.');

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) throw notFound('No account found for that email. Check the spelling or create an account.');
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'That password doesn’t match. Try again.');
  }
  const token = await startSession(user._id);
  res.json({ token, user: toUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json(toUser(req.user));
});

router.post('/logout', requireAuth, async (req, res) => {
  await endSession(req.token);
  res.status(204).end();
});
