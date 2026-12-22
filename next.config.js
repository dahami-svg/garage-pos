/** @type {import("next").NextConfig} */
export default {
  reactStrictMode: true,
  async rewrites() {
    const target = process.env.BACKEND_PROXY_URL || "http://localhost:5000";
    return [
      {
        source: "/api/:path*",
        destination: `${target}/api/:path*`,
      },
    ];
  },
};
