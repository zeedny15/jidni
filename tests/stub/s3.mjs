// A small in-memory S3, used by the test suite only: enough of the protocol to
// check that JARVIS stores, reads (with ranges) and removes files through it.
import { createServer } from "node:http";

export function startS3Stub(port = 0) {
  const files = new Map();
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://s3");
    const [, , ...rest] = decodeURIComponent(url.pathname).split("/");
    const key = rest.join("/");
    const parts = [];
    for await (const part of req) parts.push(part);
    let body = Buffer.concat(parts);
    const xml = (text) => res.writeHead(200, { "content-type": "application/xml" }).end(`<?xml version="1.0"?>${text}`);
    if (req.method === "PUT") {
      if (/aws-chunked|STREAMING/.test(`${req.headers["content-encoding"]} ${req.headers["x-amz-content-sha256"]}`)) {
        const out = [];
        for (let at = 0; at < body.length; ) {
          const line = body.indexOf("\r\n", at);
          const size = parseInt(body.subarray(at, line).toString(), 16);
          if (!size) break;
          out.push(body.subarray(line + 2, line + 2 + size));
          at = line + 4 + size;
        }
        body = Buffer.concat(out);
      }
      files.set(key, { body, type: req.headers["content-type"] });
      return res.writeHead(200, { etag: '"x"' }).end();
    }
    if (req.method === "POST" && url.searchParams.has("delete")) {
      for (const m of body.toString().matchAll(/<Key>([^<]+)<\/Key>/g)) files.delete(m[1]);
      return xml("<DeleteResult/>");
    }
    if (url.searchParams.has("list-type")) {
      const found = [...files.keys()].filter((k) => k.startsWith(url.searchParams.get("prefix") ?? ""));
      return xml(`<ListBucketResult><IsTruncated>false</IsTruncated>${found.map((k) => `<Contents><Key>${k}</Key></Contents>`).join("")}</ListBucketResult>`);
    }
    const file = files.get(key);
    if (!file) return res.writeHead(404, { "content-type": "application/xml" }).end(req.method === "HEAD" ? undefined : "<Error><Code>NoSuchKey</Code></Error>");
    const range = /bytes=(\d+)-(\d+)/.exec(req.headers.range ?? "");
    const slice = range ? file.body.subarray(Number(range[1]), Number(range[2]) + 1) : file.body;
    res.writeHead(range ? 206 : 200, { "content-type": file.type, "content-length": slice.length, etag: '"x"' }).end(req.method === "HEAD" ? undefined : slice);
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}`, files, close: () => new Promise((r) => server.close(r)) })));
}

if (process.argv[1]?.endsWith("s3.mjs")) console.log((await startS3Stub(Number(process.argv[2] ?? 4020))).url);
