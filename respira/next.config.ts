import type { NextConfig } from "next";
import path from "node:path";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const isExport = process.env.RESPIRA_OUTPUT === "export";

const config: NextConfig = {
  basePath: basePath || undefined,
  output: isExport ? "export" : undefined,
  trailingSlash: isExport,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
  turbopack: { root: path.resolve(".") },
  // Berkas aset besar bernama tetap; revalidasi harian cukup aman.
  ...(isExport
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/:dir(models|histology|radiology|audio)/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
            },
            {
              source: "/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "X-Frame-Options", value: "SAMEORIGIN" },
              ],
            },
          ];
        },
      }),
};
export default config;
