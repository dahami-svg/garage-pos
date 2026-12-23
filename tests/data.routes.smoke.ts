import { hash } from "bcryptjs";
import { Long, MongoClient } from "mongodb";
import type { AddressInfo } from "node:net";

const base = process.env.TEST_MONGODB_URL || "mongodb://127.0.0.1:27017";
const databaseName = `garage_pos_routes_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const url = new URL(base);
url.pathname = `/${databaseName}`;
process.env.DATABASE_URL = url.toString();

await import("../scripts/ensure-indexes");
const { db } = await import("../src/server/config/db");
const { default: app } = await import("../src/server/app");
const client = new MongoClient(process.env.DATABASE_URL);
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

try {
  const role = await db.roles.create({ data: { role_name: "Administrator" } });
  await db.users.create({ data: {
    user_code: "USR-ADMIN", username: "admin", full_name: "Test Administrator",
    password_hash: await hash("test-password", 10), is_active: true,
    user_roles: { create: { role_id: role.id } },
  } });
  const customer = await db.customers.create({ data: {
    customer_code: "CUS-TEST", full_name: "Test Customer", phone: "000",
  } });
  const vehicleType = await db.vehicle_types.create({ data: { type_name: "Car" } });
  const vehicle = await db.vehicles.create({ data: {
    vehicle_code: "VEH-TEST", registration_number: "TEST-001",
    customer_id: customer.id, vehicle_type_id: vehicleType.id,
  } });
  await client.db(databaseName).collection("vehicles").updateOne(
    { _id: Long.fromBigInt(vehicle.id) },
    { $set: { created_at: "now(", year: Long.fromNumber(2020) } },
  );
  const login = await fetch(`${origin}/auth/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "test-password" }),
  });
  if (login.status !== 200) throw new Error(`Administrator login failed: ${login.status}`);
  const cookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
  const paths = [
    "/attendances", "/attendances/summary", "/attendances/settings/standard-hours",
    "/customers", "/dashboard", "/employees", "/employees/linkable-users",
    "/expenses", "/expenses/categories", "/inventory/suppliers", "/inventory/parts",
    "/inventory/movements", "/payments", "/payments/summary", "/payments/outstanding-invoices",
    "/purchases", "/purchases/suppliers", "/purchases/next-code", "/purchases/parts",
    "/repair-jobs", "/repair-jobs/options", "/repair-jobs/next-code",
    "/reports", "/reports/hub", "/reports/daily-profit",
    "/sales", "/sales/invoices", "/sales/repair-jobs", "/sales/parts",
    "/settings", "/settings/branding", "/suppliers", "/users", "/users/roles",
    "/users/permissions", "/vehicles",
  ];
  const failures: string[] = [];
  for (const path of paths) {
    const response = await fetch(`${origin}${path}`, { headers: { cookie } });
    if (!response.ok) failures.push(`${path}: ${response.status} ${await response.text()}`);
    else if (path === "/vehicles") {
      const payload = await response.json();
      if (payload.data?.[0]?.reg !== "TEST-001" || payload.data?.[0]?.year !== 2020) {
        failures.push("/vehicles: MongoDB bigint record was not serialized correctly");
      }
    }
  }
  if (failures.length) throw new Error(failures.join("\n"));
  console.log(`Data route smoke test passed (${paths.length} endpoints).`);
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
  await client.db(databaseName).dropDatabase();
  await client.close();
}
