import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "../../../generated/prisma/client";

// On Vercel the Prisma client is bundled into api/index.js, so it cannot find
// the query engine beside itself. Point Prisma at the generated engine file.
if (process.env.VERCEL === "1" && !process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
  try {
    const engineDir = path.join(process.cwd(), "generated/prisma");
    const engine = fs
      .readdirSync(engineDir)
      .find((name) => name.includes("query_engine") && name.endsWith(".node"));
    if (engine) process.env.PRISMA_QUERY_ENGINE_LIBRARY = path.join(engineDir, engine);
  } catch {
    // The engine path is a fallback; Prisma will report a clear error if missing.
  }
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is missing from the .env file");
}
if (!/^mongodb(\+srv)?:\/\//.test(databaseUrl)) {
  throw new Error("DATABASE_URL must be a MongoDB connection string (mongodb:// or mongodb+srv://)");
}

// MongoDB has no autoincrement(). Numeric IDs are kept so the REST API and all
// existing id parsing code keep working exactly as before.
// Interactive transactions on a remote MongoDB Atlas cluster can exceed
// Prisma's 5s default (repair-job part additions perform several reads/writes
// including stock movements). Raise the global defaults so those operations
// complete instead of failing with "Transaction already closed".
const rawPrisma = new PrismaClient({
  transactionOptions: { maxWait: 15000, timeout: 20000 },
});

async function nextId(model: string): Promise<bigint> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const sequence = await rawPrisma.id_sequences.findUnique({ where: { name: model } });
    if (sequence) {
      const updated = await rawPrisma.id_sequences.update({
        where: { name: model },
        data: { next_value: { increment: 1n } },
      });
      return updated.next_value - 1n;
    }

    const max = await (rawPrisma as any)[model].aggregate({ _max: { id: true } });
    const next = BigInt(max?._max?.id ?? 0) + 1n;
    try {
      await rawPrisma.id_sequences.create({
        data: { name: model, next_value: next + 1n },
      });
      return next;
    } catch {
      // Another request created the sequence first; retry on the next loop.
    }
  }
  throw new Error(`Could not allocate an ID for ${model}`);
}

export const prisma = rawPrisma.$extends({
  query: {
    $allModels: {
      async create({ model, args, query }) {
        const data = args.data as Record<string, unknown>;
        if (data && typeof data === "object" && !("id" in data)) {
          args.data = { ...data, id: await nextId(model) } as typeof args.data;
        }
        return query(args);
      },
      async createMany({ model, args, query }) {
        const rows = Array.isArray(args.data) ? args.data : [args.data];
        args.data = (await Promise.all(
          rows.map(async (row: any) =>
            row && typeof row === "object" && !("id" in row)
              ? { ...row, id: await nextId(model) }
              : row
          )
        )) as typeof args.data;
        return query(args);
      },
      async upsert({ model, args, query }) {
        const create = args.create as Record<string, unknown>;
        if (create && typeof create === "object" && !("id" in create)) {
          args.create = { ...create, id: await nextId(model) } as typeof args.create;
        }
        return query(args);
      },
    },
  },
});
