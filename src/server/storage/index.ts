import { createReadStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { env } from "../env";
import { notFound } from "../errors";

export interface ByteRange {
  start: number;
  end: number;
}

export interface StoredObject {
  body: ReadableStream<Uint8Array>;
  size: number;
  range?: ByteRange;
}

/** Object storage for originals and everything extracted from them. */
export interface Storage {
  readonly kind: "local" | "s3";
  readonly detail: string;
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  read(key: string): Promise<Buffer>;
  open(key: string, range?: (size: number) => ByteRange | undefined): Promise<StoredObject>;
  removePrefix(prefix: string): Promise<void>;
}

class LocalStorage implements Storage {
  readonly kind = "local";
  constructor(private readonly root: string) {}
  get detail() {
    return this.root;
  }
  private resolve(key: string) {
    const target = path.resolve(/* turbopackIgnore: true */ this.root, key);
    if (!target.startsWith(this.root + path.sep)) throw notFound();
    return target;
  }
  async put(key: string, data: Uint8Array) {
    const target = this.resolve(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  }
  async read(key: string) {
    return readFile(this.resolve(key)).catch(() => {
      throw notFound();
    });
  }
  async open(key: string, pick?: (size: number) => ByteRange | undefined) {
    const target = this.resolve(key);
    const info = await stat(target).catch(() => {
      throw notFound();
    });
    const range = pick?.(info.size);
    const body = Readable.toWeb(createReadStream(target, range)) as ReadableStream<Uint8Array>;
    return { body, size: info.size, range };
  }
  async removePrefix(prefix: string) {
    await rm(this.resolve(prefix), { recursive: true, force: true });
  }
}

class S3Storage implements Storage {
  readonly kind = "s3";
  constructor(private readonly config: NonNullable<typeof env.s3>) {}
  get detail() {
    return this.config.bucket;
  }
  private async client() {
    const sdk = await import("@aws-sdk/client-s3");
    const { region, endpoint, accessKeyId, secretAccessKey } = this.config;
    const client = new sdk.S3Client({
      region,
      endpoint,
      forcePathStyle: Boolean(endpoint),
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    });
    return { sdk, client };
  }
  async put(key: string, data: Uint8Array, contentType: string) {
    const { sdk, client } = await this.client();
    await client.send(
      new sdk.PutObjectCommand({ Bucket: this.config.bucket, Key: key, Body: data, ContentType: contentType }),
    );
  }
  async read(key: string) {
    const { body } = await this.open(key);
    return Buffer.from(await new Response(body).arrayBuffer());
  }
  async open(key: string, pick?: (size: number) => ByteRange | undefined) {
    const { sdk, client } = await this.client();
    try {
      const head = await client.send(new sdk.HeadObjectCommand({ Bucket: this.config.bucket, Key: key }));
      const size = head.ContentLength ?? 0;
      const range = pick?.(size);
      const object = await client.send(
        new sdk.GetObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
          Range: range ? `bytes=${range.start}-${range.end}` : undefined,
        }),
      );
      return { body: object.Body!.transformToWebStream() as ReadableStream<Uint8Array>, size, range };
    } catch (error) {
      if (error instanceof sdk.NotFound || error instanceof sdk.NoSuchKey) throw notFound();
      throw error;
    }
  }
  async removePrefix(prefix: string) {
    const { sdk, client } = await this.client();
    let token: string | undefined;
    do {
      const list = await client.send(
        new sdk.ListObjectsV2Command({ Bucket: this.config.bucket, Prefix: prefix + "/", ContinuationToken: token }),
      );
      const keys = (list.Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []));
      if (keys.length) {
        await client.send(new sdk.DeleteObjectsCommand({ Bucket: this.config.bucket, Delete: { Objects: keys } }));
      }
      token = list.NextContinuationToken;
    } while (token);
  }
}

let instance: Storage | undefined;

export function storage(): Storage {
  instance ??= env.s3 ? new S3Storage(env.s3) : new LocalStorage(path.join(env.dataDir, "files"));
  return instance;
}
