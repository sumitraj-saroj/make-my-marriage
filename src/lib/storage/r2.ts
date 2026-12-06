import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ApiError } from "@/lib/api/response";
import {
  getImageExtensionFromMime,
  type AllowedImageMimeType,
} from "@/lib/workspace/helpers";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}

const globalForR2 = globalThis as typeof globalThis & {
  __mmmR2Client?: {
    cacheKey: string;
    client: S3Client;
  };
};

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() ?? "";

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }

  return { accountId, accessKeyId, secretAccessKey, bucketName };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

export function requireR2Config(): R2Config {
  const config = getR2Config();
  if (!config) {
    throw new ApiError(
      503,
      "EXTERNAL_SERVICE_ERROR",
      "Cloud photo storage is not configured yet. Add R2 credentials in environment settings to enable uploads.",
      { subCode: "STORAGE_NOT_CONFIGURED" }
    );
  }
  return config;
}

function getR2Client(config: R2Config): S3Client {
  const cacheKey = `${config.accountId}:${config.accessKeyId}:${config.bucketName}`;
  if (globalForR2.__mmmR2Client?.cacheKey === cacheKey) {
    return globalForR2.__mmmR2Client.client;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  globalForR2.__mmmR2Client = { cacheKey, client };
  return client;
}

function isS3NotFoundError(err: unknown): boolean {
  const s3Err = err as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    s3Err?.$metadata?.httpStatusCode === 404 ||
    s3Err?.name === "NotFound" ||
    s3Err?.name === "NoSuchKey" ||
    s3Err?.Code === "NoSuchKey"
  );
}

function isS3PreconditionFailedError(err: unknown): boolean {
  const s3Err = err as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    s3Err?.$metadata?.httpStatusCode === 412 ||
    s3Err?.name === "PreconditionFailed" ||
    s3Err?.Code === "PreconditionFailed"
  );
}

function sanitizeDownloadFilename(filename: string): string {
  const cleaned = filename
    .replace(/[\r\n"\\/]/g, "-")
    .replace(/[^\x20-\x7E]/g, "")
    .trim();
  return cleaned.slice(0, 120) || "wedding-photo.jpg";
}

function encodeCopySource(bucketName: string, key: string): string {
  const encodedKey = key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${bucketName}/${encodedKey}`;
}

export function buildPhotoStagingKey(weddingId: string, photoId: string): string {
  return `staging/${weddingId}/${photoId}`;
}

export function buildPhotoFinalKey(
  weddingId: string,
  photoId: string,
  copyNonce: string,
  mimeType: AllowedImageMimeType
): string {
  const ext = getImageExtensionFromMime(mimeType);
  return `weddings/${weddingId}/gallery/${photoId}-${copyNonce}.${ext}`;
}

export function buildCoverStagingPrefix(
  weddingId: string,
  scope: "wedding" | "event",
  targetId: string
): string {
  return `staging/${weddingId}/covers/${scope}-${targetId}-`;
}

export function buildCoverStagingKey(
  weddingId: string,
  scope: "wedding" | "event",
  targetId: string,
  nonce: string
): string {
  return `${buildCoverStagingPrefix(weddingId, scope, targetId)}${nonce}`;
}

export function buildCoverFinalKey(
  weddingId: string,
  scope: "wedding" | "event",
  targetId: string,
  nonce: string,
  mimeType: AllowedImageMimeType
): string {
  const ext = getImageExtensionFromMime(mimeType);
  return `weddings/${weddingId}/covers/${scope}-${targetId}-${nonce}.${ext}`;
}

export async function createPresignedPutUrl(params: {
  key: string;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  expiresInSeconds?: number;
}): Promise<string> {
  const config = requireR2Config();
  const client = getR2Client(config);

  try {
    const command = new PutObjectCommand({
      Bucket: config.bucketName,
      Key: params.key,
      ContentType: params.mimeType,
      ContentLength: params.sizeBytes,
    });

    return await getSignedUrl(client, command, {
      expiresIn: params.expiresInSeconds ?? 600,
    });
  } catch {
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to prepare photo upload link right now."
    );
  }
}

export async function createPresignedGetUrl(params: {
  key: string;
  expiresInSeconds?: number;
  downloadFilename?: string;
}): Promise<string> {
  const config = requireR2Config();
  const client = getR2Client(config);

  try {
    const command = new GetObjectCommand({
      Bucket: config.bucketName,
      Key: params.key,
      ...(params.downloadFilename
        ? {
            ResponseContentDisposition: `attachment; filename="${sanitizeDownloadFilename(
              params.downloadFilename
            )}"`,
          }
        : {}),
    });

    return await getSignedUrl(client, command, {
      expiresIn: params.expiresInSeconds ?? 1200,
    });
  } catch {
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to access photo storage right now."
    );
  }
}

export async function signR2KeyOrNull(
  key: string | null | undefined,
  expiresInSeconds = 1200
): Promise<string | null> {
  if (!key) return null;
  if (!isR2Configured()) return null;
  try {
    return await createPresignedGetUrl({ key, expiresInSeconds });
  } catch {
    return null;
  }
}

export interface R2ObjectHead {
  contentLength: number;
  etag: string | null;
  contentType: string | null;
}

export async function headR2Object(key: string): Promise<R2ObjectHead | null> {
  const config = requireR2Config();
  const client = getR2Client(config);

  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: config.bucketName,
        Key: key,
      })
    );
    return {
      contentLength: typeof res.ContentLength === "number" ? res.ContentLength : 0,
      etag: res.ETag ?? null,
      contentType: res.ContentType ?? null,
    };
  } catch (err) {
    if (isS3NotFoundError(err)) {
      return null;
    }
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to verify uploaded photo in storage."
    );
  }
}

export async function getR2ObjectHeaderBytes(
  key: string,
  byteCount = 16
): Promise<Uint8Array | null> {
  const config = requireR2Config();
  const client = getR2Client(config);

  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        Range: `bytes=0-${Math.max(0, byteCount - 1)}`,
      })
    );
    if (!res.Body) return null;
    return await res.Body.transformToByteArray();
  } catch (err) {
    if (isS3NotFoundError(err)) {
      return null;
    }
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to inspect uploaded image file."
    );
  }
}

export async function copyR2ObjectWithEtag(params: {
  sourceKey: string;
  destinationKey: string;
  etag: string | null;
  contentType: AllowedImageMimeType;
}): Promise<void> {
  const config = requireR2Config();
  const client = getR2Client(config);

  try {
    await client.send(
      new CopyObjectCommand({
        Bucket: config.bucketName,
        CopySource: encodeCopySource(config.bucketName, params.sourceKey),
        Key: params.destinationKey,
        ...(params.etag ? { CopySourceIfMatch: params.etag } : {}),
        ContentType: params.contentType,
        MetadataDirective: "REPLACE",
      })
    );
  } catch (err) {
    if (isS3PreconditionFailedError(err)) {
      throw new ApiError(
        409,
        "CONFLICT",
        "This upload changed while confirming. Please try uploading again."
      );
    }
    if (isS3NotFoundError(err)) {
      throw new ApiError(
        404,
        "NOT_FOUND",
        "Uploaded file could not be found in staging storage."
      );
    }
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to finalize photo in storage."
    );
  }
}

export async function deleteR2Object(
  key: string,
  options?: { ignoreMissing?: boolean }
): Promise<void> {
  const config = requireR2Config();
  const client = getR2Client(config);

  try {
    await client.send(
      new DeleteObjectCommand({
        Bucket: config.bucketName,
        Key: key,
      })
    );
  } catch (err) {
    if (options?.ignoreMissing && isS3NotFoundError(err)) {
      return;
    }
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to delete photo from cloud storage."
    );
  }
}

function asciiSlice(bytes: Uint8Array, start: number, end: number): string {
  if (bytes.length < end) return "";
  let out = "";
  for (let i = start; i < end; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

const HEIF_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "mif1",
  "msf1",
  "heif",
]);

/**
 * Detect image container format purely from the first 16 magic bytes.
 */
export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array
): AllowedImageMimeType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    asciiSlice(bytes, 0, 4) === "RIFF" &&
    asciiSlice(bytes, 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  if (bytes.length >= 12 && asciiSlice(bytes, 4, 8) === "ftyp") {
    const brand = asciiSlice(bytes, 8, 12).toLowerCase();
    if (HEIF_BRANDS.has(brand)) {
      return brand === "mif1" || brand === "msf1" || brand === "heif"
        ? "image/heif"
        : "image/heic";
    }
  }

  return null;
}

export function verifyImageMagicBytes(
  bytes: Uint8Array,
  expectedMimeType: AllowedImageMimeType
): boolean {
  const detected = detectImageMimeFromMagicBytes(bytes);
  if (!detected) return false;
  if (detected === expectedMimeType) return true;

  // HEIC and HEIF share ISO BMFF container brands across Apple/Android encoders
  const isBothHeifFamily =
    (detected === "image/heic" || detected === "image/heif") &&
    (expectedMimeType === "image/heic" || expectedMimeType === "image/heif");
  return isBothHeifFamily;
}
