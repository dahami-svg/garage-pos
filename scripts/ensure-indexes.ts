import "dotenv/config";
import { MongoClient } from "mongodb";
import schema from "../src/server/config/mongo-schema.json";

const uri = process.env.DATABASE_URL;
if (!uri) throw new Error("DATABASE_URL is required");

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
try {
  const database = client.db();
  for (const [name, model] of Object.entries(schema)) {
    for (const fields of model.unique) {
      const keys = Object.fromEntries(fields.map((field) => [field === "id" ? "_id" : field, 1]));
      const optional = fields.length === 1 && model.fields[fields[0]]?.optional;
      await database.collection(name).createIndex(keys, {
        unique: true,
        ...(optional ? { partialFilterExpression: { [fields[0]]: { $type: "string" } } } : {}),
      });
    }
  }
  await database.collection("sessions").createIndex(
    { expires_at: 1 },
    { expireAfterSeconds: 0 },
  );
  console.log("MongoDB unique indexes are ready.");
} finally {
  await client.close();
}
