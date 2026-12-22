# Garage POS

Next.js 15, React 19, Tailwind CSS 4, and MongoDB project.

## Development

- `npm install`
- Set `DATABASE_URL` to a MongoDB replica set connection string in `.env`.
- Run `npm run db:indexes` when initializing a new database.
- `npm run dev` serves the UI and API in one Next.js process.

## Project structure

- `app/` contains the Next.js UI entry point and global styles.
- `src/app/` contains the Next.js App Router entry point and global styles.
- `src/pages/api/[...path].ts` mounts the existing Express API inside Next.js.
- `src/components/` contains client components; `src/lib/` contains shared client utilities.
- `src/server/` contains API routes, business services, and direct MongoDB access.
- `src/server/config/db.ts` implements database operations and transactions.
- `src/server/config/mongo-schema.json` defines collection fields and relations.
- `scripts/ensure-indexes.ts` creates unique indexes; `tests/db.smoke.ts` tests an isolated database.

MongoDB must use a replica set because inventory, payments, and repair flows use multi-document transactions.
