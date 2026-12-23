import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";
import { db } from "./db";

// A shared rate-limit store. Vercel runs many short-lived function instances,
// so an in-memory counter would be reset on every cold start and every new
// instance. Keeping the counters in MongoDB makes the login limit reliable.
const COLLECTION = "rate_limits";
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  if (value && typeof value === "object") {
    // Raw MongoDB commands return BSON numbers as extended JSON.
    const first = Object.values(value as Record<string, unknown>)[0];
    if (typeof first === "string" || typeof first === "number") return Number(first);
  }
  return 0;
}

function readInfo(document: Record<string, unknown> | undefined): ClientRateLimitInfo {
  const count = toNumber(document?.count) || 1;
  const reset = toNumber(document?.expiresAt);
  return {
    totalHits: count,
    resetTime: reset ? new Date(reset) : new Date(Date.now() + DEFAULT_WINDOW_MS),
  };
}

export class MongoRateLimitStore implements Store {
  private windowMs = DEFAULT_WINDOW_MS;

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const result: any = await db.$runCommandRaw({
      find: COLLECTION,
      filter: { _id: key },
      limit: 1,
    });
    const document = result?.cursor?.firstBatch?.[0] as Record<string, unknown> | undefined;
    if (!document) return undefined;
    if (toNumber(document.expiresAt) <= Date.now()) return undefined;
    return readInfo(document);
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const now = Date.now();
    const expiresAt = now + this.windowMs;

    // Reset an expired window first. This document is not upserted because the
    // query contains a condition on expiresAt.
    const reset: any = await db.$runCommandRaw({
      findAndModify: COLLECTION,
      query: { _id: key, expiresAt: { $lte: now } },
      update: { $set: { count: 1, expiresAt } },
      new: true,
    });
    if (reset?.value) return readInfo(reset.value);

    const result: any = await db.$runCommandRaw({
      findAndModify: COLLECTION,
      query: { _id: key },
      update: { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      upsert: true,
      new: true,
    });
    return readInfo(result?.value);
  }

  async decrement(key: string): Promise<void> {
    await db.$runCommandRaw({
      update: COLLECTION,
      updates: [{ q: { _id: key }, u: { $inc: { count: -1 } } }],
    });
  }

  async resetKey(key: string): Promise<void> {
    await db.$runCommandRaw({
      delete: COLLECTION,
      deletes: [{ q: { _id: key }, limit: 1 }],
    });
  }

  async resetAll(): Promise<void> {
    await db.$runCommandRaw({
      delete: COLLECTION,
      deletes: [{ q: {}, limit: 0 }],
    });
  }

  shutdown(): void {
    // No timers or connections owned by this store.
  }
}
