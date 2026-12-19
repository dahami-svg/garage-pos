import fs from "node:fs";
import path from "node:path";

// Prisma generates a required (or bigint-only) `id` in model inputs. Our client
// extension supplies numeric IDs from id_sequences, so those inputs must allow
// the ID to be omitted and to be supplied as a JS number. This script makes
// that type-only adjustment after generate.
const modelsDir = path.resolve(process.cwd(), "generated/prisma/models");

if (!fs.existsSync(modelsDir)) {
  console.error(`Generated models not found at ${modelsDir}`);
  process.exit(1);
}

let patchedFiles = 0;
let patchedFields = 0;

for (const file of fs.readdirSync(modelsDir)) {
  if (!file.endsWith(".ts")) continue;
  const filePath = path.join(modelsDir, file);
  const source = fs.readFileSync(filePath, "utf8");

  let inType = false;
  let inOutputType = false;
  let fileChanges = 0;

  const lines = source.split("\n").map((line) => {
    if (line.startsWith("export type ")) {
      const name = line.slice("export type ".length).split(/[ =<]/)[0];
      inType = line.trimEnd().endsWith("{");
      inOutputType = /(OutputType|Model|Payload)$/.test(name);
      return line;
    }
    if (line === "}") {
      inType = false;
      inOutputType = false;
      return line;
    }
    if (inType && !inOutputType && /^  id: bigint(?: \| number)?$/.test(line)) {
      fileChanges += 1;
      return "  id?: bigint | number";
    }
    return line;
  });

  if (fileChanges > 0) {
    fs.writeFileSync(filePath, lines.join("\n"), "utf8");
    patchedFiles += 1;
    patchedFields += fileChanges;
  }
}

console.log(`Patched optional numeric IDs in ${patchedFiles} generated model files (${patchedFields} fields).`);
