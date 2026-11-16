import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Chromium and Puppeteer must stay out of the bundle; the report routes read fonts and Paged.js from disk.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  outputFileTracingIncludes: {
    "/api/reports/**": [
      "./node_modules/@fontsource/{lato,bebas-neue,barlow}/files/*-latin-[0-9]*-normal.woff2",
      "./node_modules/pagedjs/dist/paged.polyfill.min.js",
    ],
    "/api/reports/**/pdf": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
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
