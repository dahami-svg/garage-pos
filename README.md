# Garage POS

Garage POS runs as one Next.js application with a MongoDB database. The existing REST API is mounted at `/api` through a Next.js API route.

Application code is under `src/`: `app` for routing and styles, `pages/api` for the Express adapter, `components` for the UI, `lib` for client utilities, and `server` for API and MongoDB code. Database index setup is in `scripts/`; tests are in `tests/`.

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your MongoDB replica set.
3. On a new database, create unique indexes: `npm run db:indexes`
4. Start locally: `npm run dev`

MongoDB transactions require a replica set. MongoDB Atlas clusters provide one. The database URL is used only on the server; do not prefix it with `NEXT_PUBLIC_`.

## Checks

- `npm run build`
- `npm run typecheck`
- `npm test`
- `npm run test:db` uses local MongoDB (or `TEST_MONGODB_URL`) and removes its temporary test database.
- `GET /api/health` checks the MongoDB connection.

