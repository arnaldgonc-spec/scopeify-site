import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The marketing page is the hand-built public/index.html; serve it at "/".
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }], afterFiles: [], fallback: [] };
  },
  // www is the canonical address, so the bare domain sends visitors there permanently.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "tryscopeify.com" }],
        destination: "https://www.tryscopeify.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
