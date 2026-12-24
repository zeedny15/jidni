import type { NextConfig } from "next";

const config: NextConfig = {
  // The Docker image carries only what runs; everywhere else `npm start` serves the project folder.
  output: process.env.JARVIS_STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  agentRules: false,
  // Native / WASM packages that must be loaded by Node, not bundled.
  serverExternalPackages: [
    "@electric-sql/pglite",
    "@electric-sql/pglite-pgvector",
    "@huggingface/transformers",
    "@napi-rs/canvas",
    "mathjax-full",
    "onnxruntime-node",
    "pdfjs-dist",
    "pdfmake",
    "pg",
    "sharp",
    "tesseract.js",
  ],
  // Files these packages open at runtime; the tracer cannot see them.
  outputFileTracingIncludes: {
    "/api/**": [
      "./drizzle/**",
      "./assets/**",
      "./node_modules/pdfjs-dist/{cmaps,standard_fonts,wasm,iccs}/**",
      "./node_modules/pdfjs-dist/legacy/build/**",
      "./node_modules/@electric-sql/pglite/dist/**",
      "./node_modules/@electric-sql/pglite-pgvector/dist/**",
      // OCR runs in a worker thread, which loads its own modules.
      "./node_modules/{tesseract.js,tesseract.js-core,bmp-js,idb-keyval,is-url,node-fetch,regenerator-runtime,wasm-feature-detect,zlibjs}/**",
      "./node_modules/@huggingface/{transformers,jinja,tokenizers}/{package.json,dist/**}",
      "./node_modules/{onnxruntime-common,onnxruntime-node}/{package.json,dist/**,lib/**}",
      `./node_modules/onnxruntime-node/bin/*/${process.platform}/${process.arch}/**`,
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
