import { build } from "esbuild";

// Vercel compiles the function entry but does not bundle local imports. Bundle
// all backend source into one JS file so the deployed function is self-contained.
await build({
  entryPoints: ["backend/src/server.ts"],
  outfile: "api/index.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  logLevel: "info",
});
