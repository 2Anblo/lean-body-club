# Lean Body Club

A community web app that helps college students build consistent fitness habits through small groups, weekly goals, and workout check-ins. CS 409 final project.

**Team:** Zichen Liao (database & auth) · Yuecheng Liao (backend & REST API) · Zhanbo Chen (frontend & UI/UX)

## Repository layout

```
client/   React + TypeScript + Vite frontend (mock data or the real API)
server/   Node + Express + MongoDB REST API (see server/README.md)
docs/     api.md: the REST contract the frontend expects
```

## Run the frontend

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. Click **Use the demo account** on the sign-in page, or create an account with any `@illinois.edu` email.

By default the client uses a **mock API** that stores everything in the browser's localStorage, with seed groups, people, check-ins and comments. Account → **Reset demo data** puts it back to the start.

## Run with the real backend

```bash
cd server
npm install
npm run dev          # http://localhost:4000/api, in-memory MongoDB + demo data when MONGODB_URI is unset
```

Then, in another terminal:

```bash
cd client
echo "VITE_API_MODE=http" > .env
npm run dev
```

Vite forwards `/api/*` to `http://localhost:4000`. The server seeds the same demo account (`zhanboc2@illinois.edu` / `password123`). See [server/README.md](server/README.md) for MongoDB, environment variables, tests and deployment.

Every screen goes through `client/src/api/` — `mock.ts` and `http.ts` implement the same `Api` interface (`api/types.ts`), so no page code changes when you switch.

## Frontend map

| Path | Screen |
|---|---|
| `/signin`, `/signup` | Auth (full-screen photo on phones, split layout on desktop) |
| `/` | Home: weekly goal card, my groups, suggestions, recent check-ins |
| `/groups` | Search and filter groups, join from the list |
| `/groups/:id` | Preview + Join (not a member) or feed + composer (member) |
| `/posts/:id` | One check-in with comments |
| `/progress` | Ring, minutes per day, this week's workouts, edit goal |
| `/account` | Profile, settings, reminders, log out |

Check-in, edit goal, edit profile and reminders open as dialogs (full-screen sheets on phones).

- Design tokens (colors, fonts, radii) live in `client/src/styles/tokens.css` and mirror the Figma variables.
- Layout switches at 1024px: bottom tab bar below it, sidebar above it.

## Scripts (client)

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and build to `client/dist` |
| `npm run typecheck` | Type-check only |
| `npm run preview` | Serve the production build locally |

## CI / CD (GitHub Actions)

| Workflow | When | What |
|---|---|---|
| `.github/workflows/ci.yml` | Every push to `main` and every pull request | Type-checked build of the client; API tests for the server |
| `.github/workflows/deploy.yml` | Every push to `main` (or **Run workflow** by hand) | Builds the client and publishes it to GitHub Pages |

**Live site:** https://2anblo.github.io/lean-body-club/ (talks to the live API below)

**Live API:** https://lean-body-club-api.onrender.com/api (Render free tier, MongoDB Atlas free cluster). The first request after ~15 idle minutes can take ~50 s while the service wakes up.

One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The site is served from `/lean-body-club/`, so:
- the build runs with `--base=/<repo-name>/`;
- the router uses Vite's `BASE_URL`, and images go through `assetUrl()` (`client/src/lib/asset.ts`);
- `404.html` is a copy of `index.html`, so opening or refreshing a deep link like `/groups/g-morning-runners` still loads the app.

### Pointing the live site at the real backend

This is already done (repo variables point at `https://lean-body-club-api.onrender.com/api`). To set it up again, or on another host, deploy the backend first (`render.yaml` is a ready Render Blueprint, see [server/README.md](server/README.md#deploy-render)), then:

1. Repo **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_API_MODE` = `http`
   - `VITE_API_URL` = `https://<your-backend>/api`
2. On the backend, allow CORS from `https://2anblo.github.io` (the default `CORS_ORIGINS`).
3. Re-run the **Deploy** workflow (or push to `main`).

### Other hosts

`npm run build` outputs a static site in `client/dist`. Because it is a single-page app, the host must send every unknown path to `index.html` (Netlify: `_redirects` with `/* /index.html 200`; Vercel and Render static sites: add a rewrite).
