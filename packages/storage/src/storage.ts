import { logger } from "@harvey/shared";
import fs from "node:fs";
import path from "node:path";

/**
 * Storage abstraction for durable document storage.
 *
 * Supports two backends:
 * - local: writes to the host filesystem (development only)
 * - s3: writes to an S3-compatible object store (MinIO, AWS S3, R2)
 *
 * Production deployments MUST use the S3 backend with a private bucket.
 */
export interface Storage {
  /** Store bytes at a key. Returns the key. */
  put(key: string, data: Buffer | Uint8Array, contentType?: string): Promise<string>;
  /** Retrieve bytes at a key. */
  get(key: string): Promise<Buffer>;
  /** Check if a key exists. */
  exists(key: string): Promise<boolean>;
  /** Delete bytes at a key. */
  delete(key: string): Promise<void>;
  /** Generate a time-limited signed URL for downloading (S3 only). */
  signedUrl?(key: string, expiresInSeconds?: number): Promise<string>;
}

export interface LocalStorageOptions {
  rootDir: string;
}

/**
 * Local filesystem storage. Suitable for single-node development only.
 * Not safe for multi-instance production deployments.
 */
export class LocalStorage implements Storage {
  private readonly rootDir: string;

  constructor(opts: LocalStorageOptions) {
    this.rootDir = path.resolve(opts.rootDir);
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  private fullPath(key: string): string {
    const resolved = path.resolve(this.rootDir, key);
    if (resolved !== this.rootDir && !resolved.startsWith(`${this.rootDir}${path.sep}`)) {
      throw new Error(`storage: invalid key outside root directory: ${key}`);
    }
    return resolved;
  }

  async put(key: string, data: Buffer | Uint8Array, contentType?: string): Promise<string> {
    const full = this.fullPath(key);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, Buffer.from(data));
    logger.debug({ key, size: Buffer.from(data).length, contentType }, "storage.local.put");
    return key;
  }

  async get(key: string): Promise<Buffer> {
    const full = this.fullPath(key);
    if (!fs.existsSync(full)) {
      throw new Error(`storage: key not found: ${key}`);
    }
    return fs.readFileSync(full);
  }

  async exists(key: string): Promise<boolean> {
    return fs.existsSync(this.fullPath(key));
  }

  async delete(key: string): Promise<void> {
    const full = this.fullPath(key);
    if (fs.existsSync(full)) {
      fs.unlinkSync(full);
    }
  }
}

/**
 * S3-compatible storage (MinIO, AWS S3, Cloudflare R2).
 *
 * The SDK is loaded lazily with a dynamic `import()` so the package only needs
 * `@aws-sdk/client-s3` when the S3 backend is actually used. This package is
 * ESM, so a CommonJS `require()` would throw `require is not defined`.
 */
type S3Sdk = typeof import("@aws-sdk/client-s3");
type PresignerSdk = typeof import("@aws-sdk/s3-request-presigner");

let s3SdkPromise: Promise<S3Sdk> | null = null;

function loadS3Sdk(): Promise<S3Sdk> {
  s3SdkPromise ??= import("@aws-sdk/client-s3").catch((error: unknown) => {
    s3SdkPromise = null;
    throw new Error(
      "storage: the S3 backend needs @aws-sdk/client-s3 and " +
        "@aws-sdk/s3-request-presigner installed in @harvey/storage.",
      { cause: error },
    );
  });
  return s3SdkPromise;
}

export class S3Storage implements Storage {
  private readonly opts: {
    endpoint?: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    region?: string;
    forcePathStyle?: boolean;
  };
  private readonly bucket: string;
  private clientPromise: Promise<{ s3: S3Sdk; client: InstanceType<S3Sdk["S3Client"]> }> | null = null;

  constructor(opts: {
    endpoint?: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    region?: string;
    forcePathStyle?: boolean;
  }) {
    this.opts = opts;
    this.bucket = opts.bucket;
  }

  private async client(): Promise<{ s3: S3Sdk; client: InstanceType<S3Sdk["S3Client"]> }> {
    this.clientPromise ??= (async () => {
      const s3 = await loadS3Sdk();
      const client = new s3.S3Client({
        endpoint: this.opts.endpoint,
        region: this.opts.region ?? "us-east-1",
        credentials: {
          accessKeyId: this.opts.accessKeyId,
          secretAccessKey: this.opts.secretAccessKey,
        },
        forcePathStyle: this.opts.forcePathStyle ?? false,
      });
      return { s3, client };
    })().catch((error: unknown) => {
      this.clientPromise = null;
      throw error;
    });
    return this.clientPromise;
  }

  async put(key: string, data: Buffer | Uint8Array, contentType?: string): Promise<string> {
    const { s3, client } = await this.client();
    await client.send(
      new s3.PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: Buffer.from(data),
        ContentType: contentType,
      }),
    );
    logger.debug({ key, size: Buffer.from(data).length, bucket: this.bucket, contentType }, "storage.s3.put");
    return key;
  }

  async get(key: string): Promise<Buffer> {
    const { s3, client } = await this.client();
    const response = await client.send(
      new s3.GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    const chunks: Buffer[] = [];
    const body = response.Body as AsyncIterable<Uint8Array> | undefined;
    if (!body) throw new Error(`storage: empty body for key: ${key}`);
    for await (const chunk of body) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async exists(key: string): Promise<boolean> {
    const { s3, client } = await this.client();
    try {
      await client.send(new s3.HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    const { s3, client } = await this.client();
    await client.send(new s3.DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async signedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const { s3, client } = await this.client();
    const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner") as PresignerSdk;
    return getSignedUrl(
      client,
      new s3.GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: expiresInSeconds },
    );
  }
}

/**
 * Factory: create the appropriate storage backend from env config.
 *
 * When S3_* env vars are set, uses the S3 backend. Otherwise falls back to
 * local filesystem storage under UPLOAD_DIR.
 */
export function createStorage(opts?: {
  s3Endpoint?: string;
  s3Bucket?: string;
  s3AccessKeyId?: string;
  s3SecretAccessKey?: string;
  s3Region?: string;
  s3ForcePathStyle?: boolean;
  localRoot?: string;
}): Storage {
  if (
    opts?.s3Endpoint ||
    opts?.s3Bucket ||
    process.env["S3_ENDPOINT"] ||
    process.env["S3_BUCKET"]
  ) {
    return new S3Storage({
      endpoint: opts?.s3Endpoint ?? process.env["S3_ENDPOINT"],
      bucket: opts?.s3Bucket ?? process.env["S3_BUCKET"]!,
      accessKeyId: opts?.s3AccessKeyId ?? process.env["S3_ACCESS_KEY_ID"]!,
      secretAccessKey: opts?.s3SecretAccessKey ?? process.env["S3_SECRET_ACCESS_KEY"]!,
      region: opts?.s3Region ?? process.env["S3_REGION"] ?? "us-east-1",
      forcePathStyle: opts?.s3ForcePathStyle ?? process.env["S3_FORCE_PATH_STYLE"] === "true",
    });
  }
  if (process.env["NODE_ENV"] === "production") {
    throw new Error(
      "S3_BUCKET (or S3_ENDPOINT) is required in production for durable document storage. " +
        "Set S3_BUCKET plus S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_REGION. " +
        "Local filesystem storage is single-instance only and not safe for production deployments.",
    );
  }
  return new LocalStorage({
    rootDir: opts?.localRoot ?? process.env["UPLOAD_DIR"] ?? "./uploads",
  });
}
