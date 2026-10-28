import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Member spreadsheets go up to 5 MB; leave room for multipart overhead on Server Action bodies.
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
