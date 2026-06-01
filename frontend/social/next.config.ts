import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    // BACKEND_URL is set in Docker (e.g. http://backend:8080).
    // Falls back to localhost for local dev.
    const backendUrl =
      process.env.BACKEND_URL ||
      `http://localhost:${process.env.BACKEND_PORT || "8080"}`;

    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${backendUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
