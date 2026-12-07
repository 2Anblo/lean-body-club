# server

The Lean Body Club REST API: **Node + Express 5 + MongoDB (Mongoose)**. It implements every route in [../docs/api.md](../docs/api.md) with the same validation rules and error messages as the client's mock (`client/src/api/mock.ts`).

## Run it

```bash
cd server
npm install
npm run dev        # http://localhost:4000/api, restarts on file changes
```

With no `MONGODB_URI`, development starts a throwaway **in-memory MongoDB** (the first run downloads a MongoDB binary, ~80 MB) and seeds the demo data. Everything resets when the server restarts.

To keep data, copy `.env.example` to `.env` and set `MONGODB_URI` (a free MongoDB Atlas cluster or a local `mongod`).

Then run the client against it: `client/.env` with `VITE_API_MODE=http`, and `npm run dev` in `client/`. Vite forwards `/api/*` to port 4000.

**Demo account:** `zhanboc2@illinois.edu` / `password123` (seeded; the sign-in page's "Use the demo account" fills it in).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with `--watch` |
| `npm start` | Start (production) |
| `npm test` | API tests (Node test runner + supertest, on an in-memory MongoDB) |
| `npm run seed` | Seed `MONGODB_URI` if it is empty |
| `npm run seed -- --reset` | Delete everything in `MONGODB_URI` and seed again |

## Environment (`server/.env`)

| Variable | Default | Meaning |
|---|---|---|
| `MONGODB_URI` | *(empty)* | Connection string. Required when `NODE_ENV=production`. |
| `PORT` | `4000` | Port to listen on |
| `CORS_ORIGINS` | `http://localhost:5173,https://2anblo.github.io` | Browser origins allowed to call the API |
| `SESSION_DAYS` | `30` | How long a sign-in lasts |
| `SEED_ON_START` | `true` | Seed the demo data on start when the database has no groups |

## Layout

```
src/
  index.js          start: connect, seed if empty, listen
  app.js            Express app: CORS, JSON, routes, error handler → { message }
  config.js, db.js  env settings; Mongo connection (in-memory fallback in dev)
  seed.js           demo groups, people, check-ins, likes, comments
  middleware/auth.js  Bearer token → req.user
  routes/           auth.js, users.js, groups.js, checkins.js (likes + comments live here)
  models/           User, Session, Group, Membership, CheckIn, Like, Comment
  lib/
    validate.js     input rules + student-friendly messages
    serialize.js    DB rows → API shapes; counts computed with aggregation
    week.js         Monday–Sunday weeks in America/Chicago (luxon)
    sessions.js     random tokens, stored as SHA-256 hashes
test/api.test.js    one test file covering every route
```

## Design notes

- **Auth.** Passwords are hashed with bcrypt. Sign-in creates a random 256-bit token; only its SHA-256 hash is stored in `sessions`, with a TTL index so expired sessions are cleaned up. Logout deletes the session. Sign-up and sign-in are rate limited (20 tries / 10 min / IP).
- **Authorization.** Every route except signup/login requires a token. Posting to a group needs membership (403). A private check-in (`groupId: null`) is a 404 for anyone but its author, including its likes and comments.
- **No stored counters.** `memberCount`, `likeCount`, `commentCount`, `checkInsThisWeek`, `activeMembersThisWeek` and the week summary are computed from `memberships`, `likes`, `comments` and `checkins`, batched per response (no N+1 queries), so they can't drift.
- **Idempotent actions.** Join and like are upserts on unique `(userId, groupId)` / `(userId, checkInId)` indexes, so double-clicks are harmless.
- **Group ids** are readable strings (`g-morning-runners`) so links survive a reseed. Other ids are Mongo ObjectIds sent as `id`.

## Deploy (Render)

**Current deployment:** https://lean-body-club-api.onrender.com/api (health: `/api/health`), backed by the free Atlas cluster `lean-body-club` in the Atlas project "Lean Body Club". The connection string lives only in Render's environment and each developer's `server/.env`; ask a teammate with Atlas access for an invite instead of sharing the password.

- **Redeploying:** the Render service was created from the public repo URL, so pushes do **not** auto-deploy. After changing `server/`, open the service in Render → **Manual Deploy → Deploy latest commit**. (If the repo owner installs the Render GitHub App on this repo, auto-deploy can be turned on.)
- **Resetting the live data:** `npm run seed -- --reset` with the live `MONGODB_URI` in `server/.env`. This deletes every account, check-in and comment.

To set it up from scratch:

`render.yaml` at the repo root describes a free Render web service for this folder.

1. Create a free MongoDB Atlas cluster; allow access from anywhere (`0.0.0.0/0`) and copy the connection string.
2. Render → **New → Blueprint** → pick this repo. Set `MONGODB_URI` when asked.
3. Once it is live, set the GitHub repo variables `VITE_API_MODE=http` and `VITE_API_URL=https://<service>.onrender.com/api`, then re-run the **Deploy** workflow.
