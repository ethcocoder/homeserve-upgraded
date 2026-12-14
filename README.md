# HomeServe

HomeServe is an existing home-services booking app built with React 18, Vite, Express 4, and SQLite (`better-sqlite3`). The upgrade keeps the existing stack, API paths, user accounts, service catalog, contact form, booking history, and English/Amharic support.

## Run locally

Use Node.js 20 or newer. Open two terminals from the project root.

```bash
# Terminal 1: API
cd server
npm install
cp .env.example .env
npm run dev
```

```bash
# Terminal 2: web client
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. The API runs on `http://localhost:4000`; Vite proxies `/api` to it. The SQLite file is created as `server/homeserve.db` when the API is started from the `server` directory. It is ignored by Git.

For local development, the API generates a temporary JWT secret if `JWT_SECRET` is not set. That secret changes on restart, so log in again after a restart. Set a stable secret for deployments.

## Environment configuration

Copy `server/.env.example` to `server/.env` and set:

- `JWT_SECRET`: a unique secret of at least 32 characters.
- `CLIENT_ORIGIN`: exact frontend origin, such as `https://homeserve.example.com`. Multiple origins can be comma-separated.
- `PORT`: optional API port (defaults to `4000`).
- `DB_PATH`: optional absolute path to the SQLite file on persistent storage.

For a separately hosted API, create `client/.env` with `VITE_API_BASE=https://api.example.com/api`. In local development, use `VITE_PROXY_TARGET=http://localhost:4000` only if the backend is on a different local port.

## Data safety and SQLite

Startup uses `CREATE TABLE IF NOT EXISTS` and retains the existing table definitions. The existing forward-only Amharic column migration remains safe for older databases. New indexes are created only when absent. Existing users, bookings, messages, and service rows are not deleted or reset. The service upsert preserves the prior behavior of updating only the translated service-name/description fields for matching catalog rows.

Back up the SQLite database file and its WAL files after stopping the API or use SQLite's online backup mechanism. Keep the database directory on durable storage in production; ephemeral container filesystems will lose the database when replaced.

## Deployment

1. Deploy the Express API on a Node-compatible host and configure `NODE_ENV=production`, a random `JWT_SECRET` of at least 32 characters, and the exact `CLIENT_ORIGIN`.
2. Mount durable storage for SQLite and set `DB_PATH` to a writable file path on that volume. Keep the database's write permissions limited to the application user.
3. Build the frontend with `cd client && npm ci && npm run build`, then host `client/dist` on a static host or CDN. If the API is on another origin, configure `VITE_API_BASE` at build time and include that frontend origin in the API's `CLIENT_ORIGIN` list.
4. Configure the host or reverse proxy to route `/api/*` to Express and serve the Vite build for browser routes if you want a single public origin. Enforce HTTPS at the edge and configure backups/retention for SQLite.
5. Check `GET /api/health` for a minimal API health response. The frontend preview command is for local review, not a production server.

## Existing API routes

- `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/services`
- `POST /api/bookings`, `GET /api/bookings/mine`
- `POST /api/contact`
- `GET /api/health`

Protected booking routes continue to use `Authorization: Bearer <token>`. Request bodies are bounded, SQL statements are parameterized, and the service list/history queries select only needed columns.

## Payment notice

The card flow is a simulation inherited from the original project. It validates a test number and stores only the last four digits, but it does not charge a card and is not connected to a payment processor. The interface warns users not to enter real card details. Do not enable this simulated card route in a real-money deployment; integrate a PCI-compliant payment provider first.

## Visual asset

The locally bundled living-room hero image was sourced from Unsplash search results and optimized as WebP at `client/public/assets/living-room.webp`. Source and license notes are in [`ASSET-CREDITS.md`](./ASSET-CREDITS.md). The Google Fonts stylesheet is optional; system fallbacks are provided.
