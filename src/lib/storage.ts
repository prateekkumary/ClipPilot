import "server-only";

import { Storage } from "@google-cloud/storage";
import { env } from "@/lib/env";

let _storage: Storage | null = null;

function getStorage(): Storage {
  if (_storage) return _storage;

  const projectId = env.GCS_PROJECT_ID;
  const clientEmail = env.GCS_CLIENT_EMAIL;
  const privateKey = env.GCS_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const keyFile = env.GCS_KEY_FILE;

  if (keyFile) {
    _storage = new Storage({ projectId, keyFilename: keyFile });
  } else if (clientEmail && privateKey) {
    _storage = new Storage({
      projectId,
      credentials: { client_email: clientEmail, private_key: privateKey },
    });
  } else {
    // Application Default Credentials (works on Google Cloud Run, GKE, etc.)
    _storage = new Storage({ projectId });
  }

  return _storage;
}

export function isStorageConfigured(): boolean {
  return Boolean(env.GCS_BUCKET_NAME && env.GCS_PROJECT_ID);
}

export async function uploadFile(
  key: string,
  data: Buffer | Uint8Array,
  contentType: string,
  options: { isPublic?: boolean } = {},
): Promise<string> {
  const bucket = env.GCS_BUCKET_NAME;
  if (!bucket) throw new Error("GCS_BUCKET_NAME is not configured.");

  const storage = getStorage();
  const file = storage.bucket(bucket).file(key);

  await file.save(Buffer.from(data), {
    contentType,
    metadata: { cacheControl: "public, max-age=31536000" },
  });

  if (options.isPublic) {
    await file.makePublic();
    return `https://storage.googleapis.com/${bucket}/${key}`;
  }

  return getSignedUrl(key, 3600);
}

export async function uploadStream(
  key: string,
  stream: NodeJS.ReadableStream,
  contentType: string,
): Promise<string> {
  const bucket = env.GCS_BUCKET_NAME;
  if (!bucket) throw new Error("GCS_BUCKET_NAME is not configured.");

  const storage = getStorage();
  const file = storage.bucket(bucket).file(key);

  await new Promise<void>((resolve, reject) => {
    const writeStream = file.createWriteStream({ contentType });
    stream.pipe(writeStream).on("finish", resolve).on("error", reject);
  });

  await file.makePublic();
  return `https://storage.googleapis.com/${bucket}/${key}`;
}

export async function getSignedUrl(
  key: string,
  expiresInSeconds = 3600,
): Promise<string> {
  const bucket = env.GCS_BUCKET_NAME;
  if (!bucket) throw new Error("GCS_BUCKET_NAME is not configured.");

  const storage = getStorage();
  const [url] = await storage
    .bucket(bucket)
    .file(key)
    .getSignedUrl({
      version: "v4",
      action: "read",
      expires: Date.now() + expiresInSeconds * 1000,
    });

  return url;
}

export async function deleteFile(key: string): Promise<void> {
  const bucket = env.GCS_BUCKET_NAME;
  if (!bucket) throw new Error("GCS_BUCKET_NAME is not configured.");

  const storage = getStorage();
  await storage.bucket(bucket).file(key).delete({ ignoreNotFound: true });
}

export async function fileExists(key: string): Promise<boolean> {
  const bucket = env.GCS_BUCKET_NAME;
  if (!bucket) return false;

  const storage = getStorage();
  const [exists] = await storage.bucket(bucket).file(key).exists();
  return exists;
}

export function buildStorageKey(
  workspaceId: string,
  type: "clip" | "thumbnail" | "watermark" | "source",
  filename: string,
): string {
  return `workspaces/${workspaceId}/${type}s/${filename}`;
}

export async function generateUploadSignedUrl(
  key: string,
  contentType: string,
  expiresInSeconds = 900,
): Promise<string> {
  const bucket = env.GCS_BUCKET_NAME;
  if (!bucket) throw new Error("GCS_BUCKET_NAME is not configured.");

  const storage = getStorage();
  const [url] = await storage
    .bucket(bucket)
    .file(key)
    .getSignedUrl({
      version: "v4",
      action: "write",
      expires: Date.now() + expiresInSeconds * 1000,
      contentType,
    });

  return url;
}
