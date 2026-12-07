import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { config } from './config.js';
import { HttpError } from './lib/errors.js';
import { router as authRouter } from './routes/auth.js';
import { router as checkInsRouter } from './routes/checkins.js';
import { router as groupsRouter } from './routes/groups.js';
import { router as usersRouter } from './routes/users.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Render/Heroku-style proxies, so rate limits see the real IP

  // The client sends a bearer token, not cookies, so credentials stay off.
  app.use(
    cors({
      origin(origin, cb) {
        cb(null, !origin || config.corsOrigins.includes(origin));
      },
    }),
  );
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/groups', groupsRouter);
  app.use('/api/checkins', checkInsRouter);

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'That page doesn’t exist.')));

  // Every error becomes `{ message }`; the UI shows it to the user.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'The request wasn’t valid JSON.' });
    }
    if (err?.type === 'entity.too.large') return res.status(413).json({ message: 'That request is too large.' });
    if (err instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ message: 'Some of that information isn’t valid.' });
    }
    console.error(err);
    res.status(500).json({ message: 'Something went wrong on our end. Please try again.' });
  });

  return app;
}
