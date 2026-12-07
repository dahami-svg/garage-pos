import { prisma } from "../src/config/prisma";

const dbs = await prisma.$queryRawUnsafe<any[]>(
  "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME NOT IN ('information_schema','mysql','performance_schema','sys')",
);
console.log("databases", dbs.map((d) => d.SCHEMA_NAME));

for (const d of dbs) {
  const name = d.SCHEMA_NAME as string;
  const tbl = await prisma.$queryRawUnsafe<any[]>(
    `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN ('parts','employees','customers')`,
    name,
  );
  if (tbl.length === 0) continue;
  const out: Record<string, unknown> = { db: name };
  for (const t of tbl) {
    const tname = t.TABLE_NAME as string;
    if (!/^[a-z_]+$/.test(tname)) continue;
    const c = await prisma.$queryRawUnsafe<any[]>(`SELECT COUNT(*) AS n FROM \`${name}\`.\`${tname}\``);
    out[tname] = Number(c[0].n);
  }
  console.log(out);
}

await prisma.$disconnect();
