import { Long, MongoClient } from "mongodb";

const base = process.env.TEST_MONGODB_URL || "mongodb://127.0.0.1:27017";
const databaseName = `garage_pos_smoke_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const url = new URL(base);
url.pathname = `/${databaseName}`;
process.env.DATABASE_URL = url.toString();

await import("../scripts/ensure-indexes");
const { db } = await import("../src/server/config/db");
const client = new MongoClient(process.env.DATABASE_URL);
const assert = (condition: unknown, message: string) => { if (!condition) throw new Error(message); };

try {
  const type = await db.vehicle_types.create({ data: { type_name: "Car" } });
  const customer = await db.customers.create({ data: { customer_code: "CUS-001", full_name: "Test Customer", phone: "000" } });
  assert(customer.created_at instanceof Date, "Timestamp default was not stored as a date");
  const vehicle = await db.vehicles.create({
    data: { vehicle_code: "VEH-001", registration_number: "TEST-001", customer_id: customer.id, vehicle_type_id: type.id },
    include: { customers: true, vehicle_types: true },
  });
  assert(vehicle.id === 1n, "Numeric ID allocation failed");
  assert(vehicle.customers.id === customer.id && vehicle.vehicle_types.id === type.id, "Relation loading failed");
  await client.db(databaseName).collection("vehicles").updateOne(
    { _id: Long.fromBigInt(vehicle.id) }, { $set: { created_at: "now(" } },
  );
  const { listVehicles } = await import("../src/server/services/vehicle.service");
  const listedVehicles = await listVehicles();
  assert(listedVehicles.length === 1 && listedVehicles[0].reg === "TEST-001", "Legacy vehicle timestamp broke listing");

  const matched = await db.customers.findMany({ where: { full_name: { contains: "customer", mode: "insensitive" } }, include: { vehicles: true } });
  assert(matched.length === 1 && matched[0].vehicles.length === 1, "Filtering or reverse relation failed");

  const changed = await db.vehicles.update({ where: { id: vehicle.id }, data: { mileage: { set: 123 } } });
  assert(changed.mileage === 123, "Update failed");
  const groups = await db.vehicles.groupBy({ by: ["customer_id"], _count: { _all: true } });
  assert(groups[0].customer_id === customer.id && groups[0]._count._all === 1, "Grouping failed");
  const totals = await db.vehicles.aggregate({ _max: { mileage: true } });
  assert(totals._max.mileage === 123, "Aggregation failed");
  const withCount = await db.vehicle_types.findUnique({ where: { id: type.id }, include: { _count: { select: { vehicles: true } } } });
  assert(withCount._count.vehicles === 1, "Relation count failed");
  let duplicateRejected = false;
  try { await db.customers.create({ data: { customer_code: "CUS-001", full_name: "Duplicate", phone: "000" } }); }
  catch (error: any) { duplicateRejected = error?.code === 11000; }
  assert(duplicateRejected, "Unique index failed");

  // Reproduce a database whose sequence counter lags behind existing IDs.
  await client.db(databaseName).collection("sessions").insertOne({
    _id: Long.fromNumber(435), user_id: Long.fromNumber(1),
    session_token_hash: "legacy", expires_at: new Date(0),
  });
  await client.db(databaseName).collection("id_sequences").insertOne({
    _id: "sessions", next_value: Long.fromNumber(435),
  });
  const repairedSession = await db.sessions.create({
    data: { user_id: 1n, session_token_hash: "new", expires_at: new Date(Date.now() + 60_000) },
  });
  assert(repairedSession.id === 436n, "Stale session ID sequence was not repaired");
  const concurrent = await Promise.all(Array.from({ length: 8 }, (_, i) => db.sessions.create({
    data: { user_id: 1n, session_token_hash: `concurrent-${i}`, expires_at: new Date(Date.now() + 60_000) },
  })));
  assert(new Set(concurrent.map((row: any) => row.id)).size === concurrent.length, "Concurrent session IDs collided");

  const topology = await client.db("admin").command({ hello: 1 });
  if (topology.setName) {
    await db.$transaction(async (tx: any) => {
      const added = await tx.customers.create({ data: { customer_code: "CUS-002", full_name: "Transaction Customer", phone: "000" } });
      await tx.vehicles.create({ data: { vehicle_code: "VEH-002", registration_number: "TEST-002", customer_id: added.id, vehicle_type_id: type.id } });
    });
    assert(await db.vehicles.count() === 2, "Transaction commit failed");
    try {
      await db.$transaction(async (tx: any) => {
        await tx.customers.create({ data: { customer_code: "CUS-003", full_name: "Rollback Customer", phone: "000" } });
        throw new Error("rollback");
      });
    } catch (error: any) { if (error?.message !== "rollback") throw error; }
    assert(await db.customers.count({ where: { customer_code: "CUS-003" } }) === 0, "Transaction rollback failed");
  }

  console.log("MongoDB smoke test passed.");
} finally {
  await db.$disconnect();
  await client.db(databaseName).dropDatabase();
  await client.close();
}
