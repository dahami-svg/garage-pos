import { hash } from "bcryptjs";
import { Long, MongoClient } from "mongodb";
import type { AddressInfo } from "node:net";

const base = process.env.TEST_MONGODB_URL || "mongodb://127.0.0.1:27017";
const databaseName = `garage_pos_auth_${Date.now()}_${Math.random().toString(36).slice(2)}`;
const url = new URL(base);
url.pathname = `/${databaseName}`;
process.env.DATABASE_URL = url.toString();

await import("../scripts/ensure-indexes");
const { db } = await import("../src/server/config/db");
const { default: app } = await import("../src/server/app");
const { hashSessionToken } = await import("../src/server/services/auth.service");
const { MongoRateLimitStore } = await import("../src/server/config/mongoRateLimitStore");
const client = new MongoClient(process.env.DATABASE_URL);
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const assert = (condition: unknown, message: string) => { if (!condition) throw new Error(message); };
const request = (path: string, init: RequestInit = {}) => fetch(`${origin}/api${path}`, init);
const login = (password: string, rememberMe = false) => request("/auth/login", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ username: "tester", password, rememberMe }),
});

try {
  const role = await db.roles.create({ data: { role_name: "Cashier" } });
  const user = await db.users.create({ data: {
    user_code: "USR-TEST", username: "tester", email: "tester@example.com",
    full_name: "Test User", password_hash: await hash("correct-password", 10), is_active: true,
    user_roles: { create: { role_id: role.id } },
  } });
  await client.db(databaseName).collection("sessions").insertOne({
    _id: Long.fromNumber(435), user_id: Long.fromBigInt(user.id),
    session_token_hash: "legacy", expires_at: new Date(0),
  });
  await client.db(databaseName).collection("id_sequences").insertOne({
    _id: "sessions", next_value: Long.fromNumber(435),
  });

  assert((await request("/auth/me")).status === 401, "Anonymous session was accepted");
  assert((await request("/users")).status === 401, "Protected route accepted anonymous request");
  assert((await login("wrong-password")).status === 401, "Wrong password was accepted");
  const response = await login("correct-password", true);
  assert(response.status === 200, `Valid login failed: ${response.status} ${await response.text()}`);
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert(cookie?.startsWith("chamal_session="), "Session cookie missing");
  const attributes = response.headers.get("set-cookie") ?? "";
  assert(attributes.includes("HttpOnly") && attributes.includes("SameSite=Lax"), "Session cookie attributes missing");
  const headers = { cookie: cookie! };
  const me = await request("/auth/me", { headers });
  assert(me.status === 200 && (await me.json()).user.username === "tester", "Session restoration failed");
  assert((await request("/users", { headers })).status === 403, "Cashier accessed user management");
  assert((await request("/auth/me", { headers: { cookie: "chamal_session=invalid" } })).status === 401, "Invalid token was accepted");
  const expiredToken = "a".repeat(64);
  await db.sessions.create({ data: {
    user_id: user.id, session_token_hash: hashSessionToken(expiredToken), expires_at: new Date(0),
  } });
  assert((await request("/auth/me", { headers: { cookie: `chamal_session=${expiredToken}` } })).status === 401, "Expired session was accepted");
  const orphanToken = "b".repeat(64);
  await db.sessions.create({ data: {
    user_id: 9999n, session_token_hash: hashSessionToken(orphanToken), expires_at: new Date(Date.now() + 60_000),
  } });
  assert((await request("/auth/me", { headers: { cookie: `chamal_session=${orphanToken}` } })).status === 401, "Orphan session was accepted");
  assert((await db.sessions.findMany()).some((row: any) => row.id === 436n), "Session sequence was not repaired during login");

  const logout = await request("/auth/logout", { method: "POST", headers });
  assert(logout.status === 200, "Logout failed");
  assert((await request("/auth/me", { headers })).status === 401, "Logged-out session remained valid");

  const second = await login("correct-password");
  assert(second.status === 200, "Second login failed");
  const secondCookie = second.headers.get("set-cookie")?.split(";")[0] ?? "";
  await db.users.update({ where: { id: user.id }, data: { is_active: false } });
  assert((await request("/auth/me", { headers: { cookie: secondCookie } })).status === 401, "Inactive user retained access");
  assert((await login("correct-password")).status === 401, "Inactive user could sign in");
  for (let i = 0; i < 6; i++) assert((await login("wrong-password")).status === 401, "Login limit triggered too early");
  assert((await login("wrong-password")).status === 429, "Login rate limit did not trigger");
  await new MongoRateLimitStore().resetAll();
  assert((await login("wrong-password")).status === 401, "Rate limit reset failed");
  console.log("Authentication smoke test passed.");
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
  await client.db(databaseName).dropDatabase();
  await client.close();
}
