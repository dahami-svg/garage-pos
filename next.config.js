/** @type {import("next").NextConfig} */
export default {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/api/*": ["./data/legacy-system-settings.json", "./src/server/config/mongo-schema.json"],
  },
};
