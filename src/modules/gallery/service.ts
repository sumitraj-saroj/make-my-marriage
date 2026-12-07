import { randomBytes } from "crypto";
import mongoose from "mongoose";
import { ApiError, parseObjectIdParam } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import {
  buildCoverFinalKey,
  buildCoverStagingKey,
  buildCoverStagingPrefix,
  buildPhotoFinalKey,
  buildPhotoStagingKey,
  copyR2ObjectWithEtag,
  createPresignedGetUrl,
  createPresignedPutUrl,
  deleteR2Object,
  getR2ObjectHeaderBytes,
  headR2Object,
  isR2Configured,
  requireR2Config,
  verifyImageMagicBytes,
} from "@/lib/storage/r2";
import {
  MAX_PHOTO_SIZE_BYTES,
  formatCoupleInitials,
  getImageExtensionFromMime,
  type AllowedImageMimeType,
} from "@/lib/workspace/helpers";
import type { WeddingPhoto } from "@/types/wedding";
import { Event } from "@/models/Event";
import { Photo, type PhotoDoc } from "@/models/Photo";
import { User } from "@/models/User";
import { Wedding } from "@/models/Wedding";

const PUT_EXPIRY_SECONDS = 10 * 60; // 10 minutes
const CONFIRM_GRACE_MS = 24 * 60 * 60 * 1000; // 24 hours after PUT expiry
const GET_EXPIRY_SECONDS = 20 * 60; // 20 minutes
const DOWNLOAD_EXPIRY_SECONDS = 5 * 60; // 5 minutes
const DEFAULT_PAGE_LIMIT = 24;
const MAX_PAGE_LIMIT = 48;

const PHOTO_TONE_PALETTE = [
  { bg: "#F5ECE2", border: "#DFC8AC", ink: "#7C2D36" },
  { bg: "#F3EFE8", border: "#D6C5B3", ink: "#6B4E23" },
  { bg: "#EFE8EC", border: "#D7BEC7", ink: "#7C2D36" },
  { bg: "#EAEFE8", border: "#BFCBB9", ink: "#2F5137" },
] as const;

export interface GalleryPhotoDto extends WeddingPhoto {
  url: string;
  status: "READY";
}

export interface PublicGalleryAlbumOption {
  id: string;
  name: string;
}

export interface PublicGalleryPayload {
  isDemo: boolean;
  wedding: {
    title: string;
    coupleInitials: string;
    weddingDate: string;
    timeZone: string;
    location: string;
  };
  guestUploadEnabled: boolean;
  events: PublicGalleryAlbumOption[];
  items: GalleryPhotoDto[];
  total: number;
  nextCursor: string | null;
}

interface GalleryCursorPayload {
  createdAt: string;
  id: string;
  album: string;
}

function encodeGalleryCursor(payload: GalleryCursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeGalleryCursor(
  rawCursor: string,
  expectedAlbumKey: string
): { createdAt: Date; id: mongoose.Types.ObjectId } {
  let parsed: unknown;
  try {
    const json = Buffer.from(rawCursor, "base64url").toString("utf8");
    parsed = JSON.parse(json);
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid gallery cursor.");
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof (parsed as GalleryCursorPayload).createdAt !== "string" ||
    typeof (parsed as GalleryCursorPayload).id !== "string" ||
    typeof (parsed as GalleryCursorPayload).album !== "string"
  ) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid gallery cursor.");
  }

  const candidate = parsed as GalleryCursorPayload;
  if (candidate.album !== expectedAlbumKey) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Gallery cursor does not match the active album filter."
    );
  }

  const createdAt = new Date(candidate.createdAt);
  if (Number.isNaN(createdAt.getTime())) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid gallery cursor.");
  }

  return {
    createdAt,
    id: parseObjectIdParam(candidate.id, "cursor"),
  };
}

function resolveAlbumFilter(albumEventIdParam?: string | null): {
  albumKey: string;
  mongoFilter: Record<string, unknown>;
} {
  const trimmed = albumEventIdParam?.trim();
  if (!trimmed) {
    return { albumKey: "all", mongoFilter: {} };
  }
  if (trimmed === "other") {
    return { albumKey: "other", mongoFilter: { albumEventId: null } };
  }
  const eventId = parseObjectIdParam(trimmed, "albumEventId");
  return {
    albumKey: eventId.toString(),
    mongoFilter: { albumEventId: eventId },
  };
}

function normalizeLimit(rawLimit?: number | null): number {
  if (!rawLimit || !Number.isFinite(rawLimit)) return DEFAULT_PAGE_LIMIT;
  return Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(rawLimit)));
}

function pickPalette(index: number) {
  return PHOTO_TONE_PALETTE[Math.abs(index) % PHOTO_TONE_PALETTE.length];
}

async function resolveUploaderAndEventMaps(
  weddingId: mongoose.Types.ObjectId,
  photos: PhotoDoc[]
): Promise<{
  userNames: Map<string, string>;
  eventNames: Map<string, string>;
}> {
  const userIds = Array.from(
    new Set(
      photos
        .map((p) => p.uploadedByUserId?.toString())
        .filter((id): id is string => Boolean(id))
    )
  ).map((id) => new mongoose.Types.ObjectId(id));

  const eventIds = Array.from(
    new Set(
      photos
        .map((p) => p.albumEventId?.toString())
        .filter((id): id is string => Boolean(id))
    )
  ).map((id) => new mongoose.Types.ObjectId(id));

  const [users, events] = await Promise.all([
    userIds.length > 0
      ? User.find({ _id: { $in: userIds } }).select("name").lean()
      : Promise.resolve([]),
    eventIds.length > 0
      ? Event.find({ _id: { $in: eventIds }, weddingId }).select("name").lean()
      : Promise.resolve([]),
  ]);

  return {
    userNames: new Map(users.map((u) => [u._id.toString(), u.name])),
    eventNames: new Map(events.map((e) => [e._id.toString(), e.name])),
  };
}

async function serializePhotoDocs(
  weddingId: mongoose.Types.ObjectId,
  photos: PhotoDoc[]
): Promise<GalleryPhotoDto[]> {
  if (photos.length === 0) return [];

  const [{ userNames, eventNames }, canSign] = await Promise.all([
    resolveUploaderAndEventMaps(weddingId, photos),
    Promise.resolve(isR2Configured()),
  ]);

  const signedUrls = await Promise.all(
    photos.map(async (photo) => {
      if (!canSign) return "";
      try {
        return await createPresignedGetUrl({
          key: photo.objectKey,
          expiresInSeconds: GET_EXPIRY_SECONDS,
        });
      } catch {
        return "";
      }
    })
  );

  return photos.map((photo, index) => {
    const albumId = photo.albumEventId ? photo.albumEventId.toString() : null;
    const eventName = albumId ? eventNames.get(albumId) : null;
    const userName = photo.uploadedByUserId
      ? userNames.get(photo.uploadedByUserId.toString())
      : null;
    const uploadedByLabel =
      photo.uploadedByType === "GUEST"
        ? "Wedding guest"
        : userName || "Family planner";
    const title = eventName ? `${eventName} moment` : "Wedding memory";
    const palette = pickPalette(index);
    const url = signedUrls[index] ?? "";

    return {
      id: photo._id.toString(),
      title,
      albumEventId: albumId,
      uploadedByType: photo.uploadedByType,
      uploadedByLabel,
      mimeType: photo.mimeType,
      sizeBytes: photo.sizeBytes,
      createdAt: photo.createdAt.toISOString(),
      url,
      dataUrl: url,
      status: "READY" as const,
      toneBg: palette.bg,
      toneBorder: palette.border,
      toneInk: palette.ink,
    };
  });
}

async function ensureAlbumEventBelongsToWedding(
  weddingId: string,
  albumEventId: string | null | undefined
): Promise<mongoose.Types.ObjectId | null> {
  if (!albumEventId) return null;
  const eventObjectId = parseObjectIdParam(albumEventId, "albumEventId");
  const exists = await Event.exists({
    _id: eventObjectId,
    weddingId: new mongoose.Types.ObjectId(weddingId),
  });
  if (!exists) {
    throw new ApiError(400, "VALIDATION_ERROR", "Selected ceremony album was not found.");
  }
  return eventObjectId;
}

export async function listWeddingPhotos(
  weddingId: string,
  options?: {
    albumEventId?: string | null;
    cursor?: string | null;
    limit?: number | null;
  }
): Promise<{
  items: GalleryPhotoDto[];
  total: number;
  nextCursor: string | null;
}> {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const limit = normalizeLimit(options?.limit);
  const { albumKey, mongoFilter } = resolveAlbumFilter(options?.albumEventId);

  const baseFilter: Record<string, unknown> = {
    weddingId: wId,
    status: "READY",
    ...mongoFilter,
  };

  let queryFilter: Record<string, unknown> = baseFilter;
  if (options?.cursor?.trim()) {
    const decoded = decodeGalleryCursor(options.cursor.trim(), albumKey);
    queryFilter = {
      ...baseFilter,
      $or: [
        { createdAt: { $lt: decoded.createdAt } },
        { createdAt: decoded.createdAt, _id: { $lt: decoded.id } },
      ],
    };
  }

  const [rows, total] = await Promise.all([
    Photo.find(queryFilter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean(),
    Photo.countDocuments(baseFilter),
  ]);

  const hasMore = rows.length > limit;
  const pageDocs = (hasMore ? rows.slice(0, limit) : rows) as PhotoDoc[];
  const lastDoc = pageDocs[pageDocs.length - 1];
  const nextCursor =
    hasMore && lastDoc
      ? encodeGalleryCursor({
          createdAt: lastDoc.createdAt.toISOString(),
          id: lastDoc._id.toString(),
          album: albumKey,
        })
      : null;

  const items = await serializePhotoDocs(wId, pageDocs);
  return { items, total, nextCursor };
}

export async function listSignedGalleryPreviewPhotos(
  weddingId: string,
  limit = 6
): Promise<GalleryPhotoDto[]> {
  if (!isR2Configured()) return [];
  const wId = new mongoose.Types.ObjectId(weddingId);
  const rows = await Photo.find({
    weddingId: wId,
    status: "READY",
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();

  return serializePhotoDocs(wId, rows as PhotoDoc[]);
}

export async function createPhotoUploadIntent(params: {
  weddingId: string;
  uploadedByType: "MEMBER" | "GUEST";
  uploadedByUserId: string | null;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  albumEventId?: string | null;
}): Promise<{
  photoId: string;
  uploadUrl: string;
  expiresAt: string;
}> {
  await connectToDatabase();
  const albumEventObjectId = await ensureAlbumEventBelongsToWedding(
    params.weddingId,
    params.albumEventId
  );

  requireR2Config();

  const photoObjectId = new mongoose.Types.ObjectId();
  const photoId = photoObjectId.toString();
  const uploadKey = buildPhotoStagingKey(params.weddingId, photoId);
  const expiresAt = new Date(Date.now() + PUT_EXPIRY_SECONDS * 1000);

  const uploadUrl = await createPresignedPutUrl({
    key: uploadKey,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    expiresInSeconds: PUT_EXPIRY_SECONDS,
  });

  await Photo.create({
    _id: photoObjectId,
    weddingId: new mongoose.Types.ObjectId(params.weddingId),
    uploadKey,
    objectKey: uploadKey,
    albumEventId: albumEventObjectId,
    uploadedByType: params.uploadedByType,
    uploadedByUserId: params.uploadedByUserId
      ? new mongoose.Types.ObjectId(params.uploadedByUserId)
      : null,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    etag: null,
    status: "PENDING",
    expiresAt,
    deletedAt: null,
  });

  return {
    photoId,
    uploadUrl,
    expiresAt: expiresAt.toISOString(),
  };
}

async function verifyStagedR2Image(params: {
  key: string;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  missingMessage: string;
  sizeMismatchMessage: string;
}) {
  const head = await headR2Object(params.key);
  if (!head) {
    throw new ApiError(404, "NOT_FOUND", params.missingMessage);
  }

  if (
    head.contentLength < 1 ||
    head.contentLength > MAX_PHOTO_SIZE_BYTES ||
    head.contentLength !== params.sizeBytes
  ) {
    await deleteR2Object(params.key, { ignoreMissing: true }).catch(() => {});
    throw new ApiError(400, "VALIDATION_ERROR", params.sizeMismatchMessage);
  }

  const headerBytes = await getR2ObjectHeaderBytes(params.key, 16);
  if (!headerBytes || !verifyImageMagicBytes(headerBytes, params.mimeType)) {
    await deleteR2Object(params.key, { ignoreMissing: true }).catch(() => {});
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Uploaded file is not a valid JPEG, PNG, WebP, or HEIC/HEIF image."
    );
  }

  return head;
}

export async function confirmPhotoUpload(params: {
  weddingId: string;
  photoId: string;
}): Promise<{ photo: GalleryPhotoDto }> {
  await connectToDatabase();
  requireR2Config();

  const wId = new mongoose.Types.ObjectId(params.weddingId);
  const pId = parseObjectIdParam(params.photoId, "photoId");

  const existing = await Photo.findOne({ _id: pId, weddingId: wId }).lean();
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Photo upload record not found.");
  }

  if (existing.status === "DELETED") {
    throw new ApiError(
      409,
      "CONFLICT",
      "This photo was deleted and cannot be confirmed."
    );
  }

  if (existing.status === "READY") {
    const [serialized] = await serializePhotoDocs(wId, [existing as PhotoDoc]);
    return { photo: serialized };
  }

  if (existing.expiresAt.getTime() + CONFIRM_GRACE_MS < Date.now()) {
    throw new ApiError(
      409,
      "CONFLICT",
      "This upload link expired. Please upload the photo again."
    );
  }

  const head = await verifyStagedR2Image({
    key: existing.uploadKey,
    mimeType: existing.mimeType as AllowedImageMimeType,
    sizeBytes: existing.sizeBytes,
    missingMessage: "Uploaded photo file was not found in staging storage.",
    sizeMismatchMessage: "Uploaded file size did not match the upload request.",
  });

  const copyNonce = randomBytes(6).toString("hex");
  const finalKey = buildPhotoFinalKey(
    params.weddingId,
    pId.toString(),
    copyNonce,
    existing.mimeType as AllowedImageMimeType
  );

  await copyR2ObjectWithEtag({
    sourceKey: existing.uploadKey,
    destinationKey: finalKey,
    etag: head.etag,
    contentType: existing.mimeType as AllowedImageMimeType,
  });

  const promoted = await Photo.findOneAndUpdate(
    { _id: pId, weddingId: wId, status: "PENDING" },
    {
      $set: {
        status: "READY",
        objectKey: finalKey,
        sizeBytes: head.contentLength,
        etag: head.etag,
      },
    },
    { returnDocument: "after" }
  ).lean();

  if (!promoted) {
    await deleteR2Object(finalKey, { ignoreMissing: true }).catch(() => {});
    const reread = await Photo.findOne({ _id: pId, weddingId: wId }).lean();
    if (reread?.status === "READY") {
      const [serialized] = await serializePhotoDocs(wId, [reread as PhotoDoc]);
      return { photo: serialized };
    }
    throw new ApiError(
      409,
      "CONFLICT",
      "This photo could not be confirmed because its status changed."
    );
  }

  await deleteR2Object(existing.uploadKey, { ignoreMissing: true }).catch(() => {});

  const [serialized] = await serializePhotoDocs(wId, [promoted as PhotoDoc]);
  return { photo: serialized };
}

export async function getPhotoDownloadUrl(
  weddingId: string,
  rawPhotoId: string
): Promise<{ url: string }> {
  await connectToDatabase();
  requireR2Config();

  const wId = new mongoose.Types.ObjectId(weddingId);
  const pId = parseObjectIdParam(rawPhotoId, "photoId");

  const photo = await Photo.findOne({
    _id: pId,
    weddingId: wId,
    status: "READY",
  }).lean();

  if (!photo) {
    throw new ApiError(404, "NOT_FOUND", "Photo not found.");
  }

  const ext = getImageExtensionFromMime(photo.mimeType as AllowedImageMimeType);
  const url = await createPresignedGetUrl({
    key: photo.objectKey,
    expiresInSeconds: DOWNLOAD_EXPIRY_SECONDS,
    downloadFilename: `wedding-memory-${pId.toString().slice(-6)}.${ext}`,
  });

  return { url };
}

export async function deleteWeddingPhoto(
  weddingId: string,
  rawPhotoId: string
): Promise<{ deleted: true }> {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const pId = parseObjectIdParam(rawPhotoId, "photoId");

  const photo = await Photo.findOne({ _id: pId, weddingId: wId }).lean();
  if (!photo) {
    throw new ApiError(404, "NOT_FOUND", "Photo not found.");
  }

  if (photo.status === "DELETED") {
    return { deleted: true };
  }

  requireR2Config();

  await deleteR2Object(photo.objectKey, { ignoreMissing: true });
  if (photo.uploadKey !== photo.objectKey) {
    await deleteR2Object(photo.uploadKey, { ignoreMissing: true }).catch(() => {});
  }

  await Photo.updateOne(
    { _id: pId, weddingId: wId },
    {
      $set: {
        status: "DELETED",
        deletedAt: new Date(),
      },
    }
  );

  return { deleted: true };
}

export interface CoverTargetInput {
  weddingId: string;
  targetType: "WEDDING" | "EVENT";
  eventId?: string | null;
}

async function resolveCoverTarget(params: CoverTargetInput): Promise<{
  scope: "wedding" | "event";
  targetId: string;
  previousKey: string | null;
}> {
  const wId = new mongoose.Types.ObjectId(params.weddingId);
  if (params.targetType === "EVENT" || params.eventId) {
    if (!params.eventId) {
      throw new ApiError(400, "VALIDATION_ERROR", "Event ID is required for event cover uploads.");
    }
    const eId = parseObjectIdParam(params.eventId, "eventId");
    const ev = await Event.findOne({ _id: eId, weddingId: wId })
      .select("coverPhotoKey")
      .lean();
    if (!ev) {
      throw new ApiError(404, "NOT_FOUND", "Ceremony not found.");
    }
    return {
      scope: "event",
      targetId: eId.toString(),
      previousKey: ev.coverPhotoKey ?? null,
    };
  }

  const wedding = await Wedding.findOne({ _id: wId, deletedAt: null })
    .select("coverPhotoKey")
    .lean();
  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }
  return {
    scope: "wedding",
    targetId: params.weddingId,
    previousKey: wedding.coverPhotoKey ?? null,
  };
}

export async function createCoverUploadIntent(
  params: CoverTargetInput & {
    mimeType: AllowedImageMimeType;
    sizeBytes: number;
  }
): Promise<{
  uploadKey: string;
  uploadUrl: string;
  expiresAt: string;
}> {
  await connectToDatabase();
  const target = await resolveCoverTarget(params);
  requireR2Config();

  const nonce = randomBytes(8).toString("hex");
  const uploadKey = buildCoverStagingKey(
    params.weddingId,
    target.scope,
    target.targetId,
    nonce
  );
  const expiresAt = new Date(Date.now() + PUT_EXPIRY_SECONDS * 1000);
  const uploadUrl = await createPresignedPutUrl({
    key: uploadKey,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    expiresInSeconds: PUT_EXPIRY_SECONDS,
  });

  return {
    uploadKey,
    uploadUrl,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function confirmCoverUpload(
  params: CoverTargetInput & {
    uploadKey: string;
    mimeType: AllowedImageMimeType;
    sizeBytes: number;
  }
): Promise<{
  coverDataUrl: string;
}> {
  await connectToDatabase();
  const target = await resolveCoverTarget(params);
  requireR2Config();

  const expectedPrefix = buildCoverStagingPrefix(
    params.weddingId,
    target.scope,
    target.targetId
  );
  if (!params.uploadKey.startsWith(expectedPrefix)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid cover staging key.");
  }
  const nonce = params.uploadKey.slice(expectedPrefix.length);
  if (!/^[0-9a-f]{16}$/.test(nonce)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid cover staging key.");
  }

  const head = await verifyStagedR2Image({
    key: params.uploadKey,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    missingMessage: "Uploaded cover image was not found in staging storage.",
    sizeMismatchMessage: "Uploaded cover size did not match the upload request.",
  });

  const finalKey = buildCoverFinalKey(
    params.weddingId,
    target.scope,
    target.targetId,
    nonce,
    params.mimeType
  );

  await copyR2ObjectWithEtag({
    sourceKey: params.uploadKey,
    destinationKey: finalKey,
    etag: head.etag,
    contentType: params.mimeType,
  });

  const updateResult =
    target.scope === "event"
      ? await Event.updateOne(
          {
            _id: new mongoose.Types.ObjectId(target.targetId),
            weddingId: new mongoose.Types.ObjectId(params.weddingId),
          },
          { $set: { coverPhotoKey: finalKey } }
        )
      : await Wedding.updateOne(
          { _id: new mongoose.Types.ObjectId(params.weddingId), deletedAt: null },
          { $set: { coverPhotoKey: finalKey } }
        );

  if (updateResult.matchedCount !== 1) {
    await deleteR2Object(finalKey, { ignoreMissing: true }).catch(() => {});
    throw new ApiError(
      404,
      "NOT_FOUND",
      target.scope === "event" ? "Ceremony not found." : "Wedding workspace not found."
    );
  }

  await deleteR2Object(params.uploadKey, { ignoreMissing: true }).catch(() => {});
  if (target.previousKey && target.previousKey !== finalKey) {
    await deleteR2Object(target.previousKey, { ignoreMissing: true }).catch(() => {});
  }

  const coverDataUrl = await createPresignedGetUrl({
    key: finalKey,
    expiresInSeconds: GET_EXPIRY_SECONDS,
  });

  return { coverDataUrl };
}

export async function removeCoverPhoto(
  params: CoverTargetInput
): Promise<{ removed: true }> {
  await connectToDatabase();
  const target = await resolveCoverTarget(params);

  if (target.previousKey && isR2Configured()) {
    await deleteR2Object(target.previousKey, { ignoreMissing: true });
  }

  if (target.scope === "event") {
    await Event.updateOne(
      {
        _id: new mongoose.Types.ObjectId(target.targetId),
        weddingId: new mongoose.Types.ObjectId(params.weddingId),
      },
      { $set: { coverPhotoKey: null } }
    );
  } else {
    await Wedding.updateOne(
      { _id: new mongoose.Types.ObjectId(params.weddingId), deletedAt: null },
      { $set: { coverPhotoKey: null } }
    );
  }

  return { removed: true };
}

export async function resolvePublicGalleryWedding(rawToken: string) {
  const token = rawToken.trim();
  if (!token) {
    throw new ApiError(404, "NOT_FOUND", "Shared gallery was not found.");
  }

  await connectToDatabase();
  const wedding = await Wedding.findOne({
    "gallery.shareToken": token,
    deletedAt: null,
  })
    .select(
      "_id brideName groomName title weddingDate timeZone location gallery"
    )
    .lean();

  if (!wedding || !wedding.gallery.isEnabled) {
    throw new ApiError(404, "NOT_FOUND", "Shared gallery was not found.");
  }

  return wedding;
}

export async function getPublicGalleryByToken(
  rawToken: string,
  options?: {
    albumEventId?: string | null;
    cursor?: string | null;
    limit?: number | null;
  }
): Promise<PublicGalleryPayload> {
  const wedding = await resolvePublicGalleryWedding(rawToken);
  const weddingId = wedding._id.toString();

  const [eventDocs, photoPage] = await Promise.all([
    Event.find({ weddingId: wedding._id })
      .sort({ startsAt: 1, _id: 1 })
      .select("_id name")
      .lean(),
    listWeddingPhotos(weddingId, options),
  ]);

  return {
    isDemo: false,
    wedding: {
      title: wedding.title,
      coupleInitials: formatCoupleInitials(wedding.groomName, wedding.brideName),
      weddingDate: wedding.weddingDate,
      timeZone: wedding.timeZone,
      location: wedding.location.formattedAddress,
    },
    guestUploadEnabled: wedding.gallery.guestUploadEnabled,
    events: eventDocs.map((ev) => ({
      id: ev._id.toString(),
      name: ev.name,
    })),
    items: photoPage.items,
    total: photoPage.total,
    nextCursor: photoPage.nextCursor,
  };
}

export async function createPublicGalleryUploadIntent(params: {
  token: string;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  albumEventId?: string | null;
}): Promise<{
  weddingId: string;
  photoId: string;
  uploadUrl: string;
  expiresAt: string;
}> {
  const wedding = await resolvePublicGalleryWedding(params.token);
  if (!wedding.gallery.guestUploadEnabled) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Guest photo uploads are currently closed by the couple."
    );
  }

  const intent = await createPhotoUploadIntent({
    weddingId: wedding._id.toString(),
    uploadedByType: "GUEST",
    uploadedByUserId: null,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    albumEventId: params.albumEventId,
  });

  return {
    weddingId: wedding._id.toString(),
    ...intent,
  };
}

export async function confirmPublicGalleryUpload(params: {
  token: string;
  photoId: string;
}): Promise<{ photo: GalleryPhotoDto }> {
  const wedding = await resolvePublicGalleryWedding(params.token);
  if (!wedding.gallery.guestUploadEnabled) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "Guest photo uploads are currently closed by the couple."
    );
  }
  return confirmPhotoUpload({
    weddingId: wedding._id.toString(),
    photoId: params.photoId,
  });
}
