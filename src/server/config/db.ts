import "dotenv/config";
import { BSON, Long, MongoClient, type ClientSession, type Document } from "mongodb";
import schema from "./mongo-schema.json";

type Args = Record<string, any>;
type Model = { fields: Record<string, { type: string; optional: boolean; default?: string }>; relations: Record<string, { model: string; many: boolean; local: string; remote: string }>; unique: string[][] };
const models = schema as Record<string, Model>;
const uri = process.env.DATABASE_URL;
if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) {
  throw new Error("DATABASE_URL must be a MongoDB connection string");
}
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000, promoteLongs: false });
const database = client.db();
const collection = (model: string): any => database.collection(model);
const notFound = (model: string) => Object.assign(new Error(`${model} record not found`), { code: "NOT_FOUND" });

function key(field: string) { return field === "id" ? "_id" : field; }
function encode(value: any): any {
  if (typeof value === "bigint") return Long.fromBigInt(value);
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object" && !(value instanceof Date) && !(value instanceof Long)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
  }
  return value;
}
function decode(value: any): any {
  if (value instanceof Long) return value.toBigInt();
  // An older schema generated the literal default "now(" for date fields.
  // Keep those imported rows readable until their timestamps are repaired.
  if (value === "now(") return new Date(0);
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k === "_id" ? "id" : k, decode(v)]));
  }
  return value;
}
function scalarFilter(field: string, value: any): any {
  const target = key(field);
  if (value === null || typeof value !== "object" || value instanceof Date || value instanceof Long || Array.isArray(value)) return { [target]: encode(value) };
  const ops: Record<string, any> = {};
  for (const [op, operand] of Object.entries(value)) {
    if (op === "equals") ops.$eq = encode(operand);
    else if (op === "not") ops.$ne = encode(operand);
    else if (op === "in") ops.$in = encode(operand);
    else if (op === "notIn") ops.$nin = encode(operand);
    else if (["gt", "gte", "lt", "lte"].includes(op)) ops[`$${op}`] = encode(operand);
    else if (["contains", "startsWith", "endsWith"].includes(op)) {
      const escaped = String(operand).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      ops.$regex = op === "contains" ? escaped : op === "startsWith" ? `^${escaped}` : `${escaped}$`;
    } else if (op === "mode" && operand === "insensitive") ops.$options = "i";
    else throw new Error(`Unsupported filter operator: ${op}`);
  }
  return { [target]: ops };
}
async function filter(model: string, where: any, session?: ClientSession): Promise<Document> {
  if (!where || !Object.keys(where).length) return {};
  const clauses: Document[] = [];
  for (const [field, value] of Object.entries(where)) {
    if (field === "AND" || field === "OR") {
      const parts = await Promise.all((Array.isArray(value) ? value : [value]).map(x => filter(model, x, session)));
      clauses.push({ [field === "AND" ? "$and" : "$or"]: parts });
    } else if (field === "NOT") {
      const part = await filter(model, value, session);
      clauses.push({ $nor: [part] });
    } else if (models[model].relations[field]) {
      const relation = models[model].relations[field];
      const rule = value as any;
      const mode = rule?.some !== undefined ? "some" : rule?.none !== undefined ? "none" : rule?.every !== undefined ? "every" : rule?.isNot !== undefined ? "isNot" : "is";
      const nested = rule?.[mode] ?? rule;
      const childWhere = await filter(relation.model, mode === "every" ? { NOT: nested } : nested, session);
      const related = await collection(relation.model).find(childWhere, { session, projection: { [key(relation.remote)]: 1 } }).toArray();
      const ids = related.map(row => row[key(relation.remote)]);
      clauses.push({ [key(relation.local)]: { [mode === "none" || mode === "isNot" || mode === "every" ? "$nin" : "$in"]: ids } });
    } else if (models[model].fields[field]) {
      clauses.push(scalarFilter(field, value));
    } else if (value && typeof value === "object") {
      // Compound unique selector, such as part_id_condition_type.
      for (const [sub, subValue] of Object.entries(value)) clauses.push(scalarFilter(sub, subValue));
    } else throw new Error(`Unknown filter field ${model}.${field}`);
  }
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}
function sort(orderBy: any): Document | undefined {
  if (!orderBy) return undefined;
  return Object.assign({}, ...(Array.isArray(orderBy) ? orderBy : [orderBy]).map((part: any) =>
    Object.fromEntries(Object.entries(part).map(([field, direction]) => [key(field), direction === "desc" ? -1 : 1]))));
}
function defaults(model: string, data: Args): Args {
  const output = { ...data };
  for (const [field, spec] of Object.entries(models[model].fields)) {
    if (field in output || !spec.default) continue;
    if (spec.default === "now()") output[field] = new Date();
    else if (spec.default === "true") output[field] = true;
    else if (spec.default === "false") output[field] = false;
    else if (/^-?\d+(\.\d+)?$/.test(spec.default)) output[field] = Number(spec.default);
    else output[field] = spec.default.replace(/^"|"$/g, "");
  }
  return output;
}
async function nextId(model: string, session?: ClientSession): Promise<bigint> {
  const sequence = collection("id_sequences");
  const latest = await collection(model).find({}, { session, projection: { _id: 1 } }).sort({ _id: -1 }).limit(1).next();
  const highest = latest?._id instanceof Long ? latest._id.toBigInt() : BigInt(latest?._id ?? 0);
  // Existing databases may contain records newer than their sequence counter.
  // Raise the counter before reserving an ID; the reservation itself is atomic.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await sequence.updateOne(
        { _id: model },
        { $max: { next_value: Long.fromBigInt(highest + 1n) } },
        { session, upsert: true },
      );
      break;
    } catch (error: any) {
      if (error?.code !== 11000 || attempt === 4) throw error;
    }
  }
  const result = await sequence.findOneAndUpdate({ _id: model }, { $inc: { next_value: Long.ONE } }, { session, returnDocument: "before" });
  if (!result) throw new Error(`Unable to assign ID for ${model}`);
  return result.next_value instanceof Long ? result.next_value.toBigInt() : BigInt(result.next_value);
}
async function relatedRows(model: string, row: Args, field: string, options: any, session?: ClientSession): Promise<any> {
  const rel = models[model].relations[field];
  if (row[rel.local] == null) return rel.many ? [] : null;
  const relationWhere = { [rel.remote]: row[rel.local] };
  const args = options === true ? {} : options;
  const where = args?.where ? { AND: [relationWhere, args.where] } : relationWhere;
  return rel.many
    ? query(rel.model, "findMany", { ...args, where }, session)
    : query(rel.model, "findFirst", { ...args, where }, session);
}
async function shape(model: string, raw: any, args: Args, session?: ClientSession): Promise<any> {
  if (!raw) return null;
  const row = decode(raw);
  for (const [field, spec] of Object.entries(models[model].fields)) {
    if ((spec.type === "Int" || spec.type === "Float") && typeof row[field] === "bigint") {
      row[field] = Number(row[field]);
    }
  }
  const select = args.select;
  const include = args.include;
  const output: Args = select ? {} : { ...row };
  if (select) for (const [field, enabled] of Object.entries(select)) {
    if (!enabled || models[model].relations[field]) continue;
    output[field] = row[field];
  }
  for (const [field, enabled] of Object.entries(select || include || {})) {
    if (enabled && models[model].relations[field]) output[field] = await relatedRows(model, row, field, enabled, session);
    if (field === "_count" && enabled) {
      const requested = enabled === true
        ? Object.keys(models[model].relations).filter(name => models[model].relations[name].many)
        : Object.keys((enabled as Args).select || {});
      output._count = Object.fromEntries(await Promise.all(requested.map(async name => {
        const related = await relatedRows(model, row, name, true, session);
        return [name, Array.isArray(related) ? related.length : Number(Boolean(related))];
      })));
    }
  }
  return output;
}
async function writeData(model: string, data: Args, session?: ClientSession, creating = false, parent?: { field: string; value: any }): Promise<{ scalar: Args; nested: [string, any][] }> {
  const input = creating ? defaults(model, data) : { ...data };
  if (parent) input[parent.field] = parent.value;
  const scalar: Args = {};
  const nested: [string, any][] = [];
  for (const [field, value] of Object.entries(input)) {
    const rel = models[model].relations[field];
    if (rel) {
      if (value && typeof value === "object" && "connect" in value && !rel.many) {
        const found = await query(rel.model, "findUnique", { where: value.connect }, session);
        if (!found) throw new Error(`Related ${rel.model} record not found`);
        scalar[rel.local] = found[rel.remote];
      } else nested.push([field, value]);
    } else if (models[model].fields[field]) scalar[key(field)] = value;
    else throw new Error(`Unknown data field ${model}.${field}`);
  }
  return { scalar, nested };
}
async function nestedWrites(model: string, row: Args, items: [string, any][], session?: ClientSession) {
  for (const [field, operation] of items) {
    const rel = models[model].relations[field];
    const parent = { field: rel.remote, value: row[rel.local] };
    if (operation?.deleteMany) await query(rel.model, "deleteMany", { where: { [rel.remote]: row[rel.local] } }, session);
    if (operation?.create) for (const data of (Array.isArray(operation.create) ? operation.create : [operation.create])) {
      await query(rel.model, "create", { data: { ...data, [parent.field]: parent.value } }, session);
    }
    if (operation?.createMany?.data) for (const data of operation.createMany.data) {
      await query(rel.model, "create", { data: { ...data, [parent.field]: parent.value } }, session);
    }
  }
}
async function query(model: string, method: string, args: Args = {}, session?: ClientSession): Promise<any> {
  const coll = collection(model);
  const where = await filter(model, args.where, session);
  const options = { session };
  if (method === "findUnique" || method === "findFirst" || method === "findUniqueOrThrow") {
    const raw = await coll.findOne(where, { ...options, sort: sort(args.orderBy) });
    if (!raw && method === "findUniqueOrThrow") throw notFound(model);
    return shape(model, raw, args, session);
  }
  if (method === "findMany") {
    let cursor = coll.find(where, options);
    if (args.orderBy) cursor = cursor.sort(sort(args.orderBy)!);
    if (args.skip) cursor = cursor.skip(args.skip);
    if (args.take !== undefined) cursor = cursor.limit(args.take);
    return Promise.all((await cursor.toArray()).map(row => shape(model, row, args, session)));
  }
  if (method === "count") return coll.countDocuments(where, options);
  if (method === "create") {
    const { scalar, nested } = await writeData(model, args.data, session, true);
    const automaticId = scalar._id === undefined;
    for (let attempt = 0; attempt < 5; attempt++) {
      if (automaticId) scalar._id = await nextId(model, session);
      try {
        await coll.insertOne(encode(scalar), options);
        break;
      } catch (error: any) {
        const duplicateId = error?.code === 11000 && (error?.keyPattern?._id || error?.keyValue?._id !== undefined);
        if (!automaticId || !duplicateId || attempt === 4) throw error;
      }
    }
    const row = decode(encode(scalar));
    await nestedWrites(model, row, nested, session);
    return shape(model, encode(scalar), args, session);
  }
  if (method === "createMany") {
    const rows = Array.isArray(args.data) ? args.data : [args.data];
    for (const data of rows) await query(model, "create", { data }, session);
    return { count: rows.length };
  }
  if (method === "update" || method === "updateMany") {
    const { scalar, nested } = await writeData(model, args.data, session);
    const set: Args = {}, inc: Args = {}, unset: Args = {};
    for (const [field, value] of Object.entries(scalar)) {
      if (value && typeof value === "object" && !(value instanceof Date) && !Array.isArray(value)) {
        if ("increment" in value) inc[field] = value.increment;
        else if ("decrement" in value) inc[field] = -value.decrement;
        else if ("set" in value) set[field] = value.set;
        else throw new Error(`Unsupported update for ${model}.${field}`);
      } else if (value === undefined) unset[field] = "";
      else set[field] = value;
    }
    if (models[model].fields.updated_at && !("updated_at" in scalar)) set.updated_at = new Date();
    const update: Args = {};
    if (Object.keys(set).length) update.$set = encode(set);
    if (Object.keys(inc).length) update.$inc = encode(inc);
    if (Object.keys(unset).length) update.$unset = unset;
    if (method === "updateMany") {
      const result = Object.keys(update).length ? await coll.updateMany(where, update, options) : { modifiedCount: 0 };
      return { count: result.modifiedCount };
    }
    const before = await coll.findOne(where, options);
    if (!before) throw notFound(model);
    if (Object.keys(update).length) await coll.updateOne({ _id: before._id }, update, options);
    const raw = await coll.findOne({ _id: before._id }, options);
    await nestedWrites(model, decode(raw), nested, session);
    return shape(model, raw, args, session);
  }
  if (method === "upsert") {
    const existing = await coll.findOne(where, options);
    return existing ? query(model, "update", { ...args, data: args.update }, session) : query(model, "create", { ...args, data: args.create }, session);
  }
  if (method === "delete" || method === "deleteMany") {
    if (method === "deleteMany") return { count: (await coll.deleteMany(where, options)).deletedCount };
    const row = await coll.findOneAndDelete(where, options);
    if (!row) throw notFound(model);
    return shape(model, row, args, session);
  }
  if (method === "aggregate" || method === "groupBy") {
    const rows = (await coll.find(where, options).toArray()).map(decode);
    const fields = ["_sum", "_max", "_min", "_avg", "_count"];
    const summarize = (items: Args[]) => Object.fromEntries(fields.filter(f => args[f]).map(f => [f,
      Object.fromEntries(Object.entries(args[f]).filter(([, enabled]) => enabled).map(([field]) => {
        const values = items.map(item => item[field]).filter(value => value != null);
        if (f === "_count") return [field, items.length];
        if (!values.length) return [field, null];
        if (f === "_sum") return [field, values.reduce((a, b) => a + Number(b), 0)];
        if (f === "_avg") return [field, values.reduce((a, b) => a + Number(b), 0) / values.length];
        return [field, values.reduce((a, b) => (f === "_max" ? a > b : a < b) ? a : b)];
      }))]));
    if (method === "aggregate") return summarize(rows);
    const by: string[] = args.by;
    const groups = new Map<string, Args[]>();
    for (const row of rows) {
      const id = JSON.stringify(by.map(field => String(row[field])));
      groups.set(id, [...(groups.get(id) || []), row]);
    }
    return [...groups.values()].map(items => ({ ...Object.fromEntries(by.map(field => [field, items[0][field]])), ...summarize(items) }));
  }
  throw new Error(`Unsupported database operation: ${model}.${method}`);
}
function facade(session?: ClientSession): any {
  return new Proxy({}, { get(_target, name: string) {
    if (name === "$transaction") return async (callback: (tx: any) => Promise<any>) => {
      const transaction = client.startSession();
      try { return await transaction.withTransaction(() => callback(facade(transaction))); }
      finally { await transaction.endSession(); }
    };
    if (name === "$disconnect") return () => client.close();
    if (name === "$connect") return () => client.connect();
    if (name === "$runCommandRaw") return async (command: Document) => {
      const result = await database.command(command, { session });
      return BSON.EJSON.serialize(result, { relaxed: false });
    };
    if (models[name]) return new Proxy({}, { get(_model, method: string) { return (args?: Args) => query(name, method, args, session); } });
    return undefined;
  }});
}

export const db = facade();
