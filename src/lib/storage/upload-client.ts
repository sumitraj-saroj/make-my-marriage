import {
  resolveImageMimeType,
  validateImageFile,
  type AllowedImageMimeType,
} from "@/lib/workspace/helpers";
import type { WeddingPhoto } from "@/types/wedding";

async function postJson<T>(
  url: string,
  body: Record<string, unknown>
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.ok) {
      return {
        ok: false,
        error:
          payload?.error?.message ||
          payload?.message ||
          "Upload request could not be completed.",
      };
    }
    return { ok: true, data: payload.data as T };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the server. Please check your connection and try again.",
    };
  }
}

async function putFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  mimeType: AllowedImageMimeType
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": mimeType,
      },
      body: file,
    });
    if (!res.ok) {
      return {
        ok: false,
        error: "Direct upload to cloud storage failed. Please try again.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        "Could not upload photo to cloud storage. Check R2 bucket CORS configuration or network connectivity.",
    };
  }
}

export async function uploadImageViaPresignedFlow<TConfirm>(params: {
  file: File;
  intentUrl: string;
  confirmUrl: string;
  intentExtra?: Record<string, unknown>;
  buildConfirmBody: (
    intentData: {
      photoId?: string;
      uploadKey?: string;
      uploadUrl: string;
    },
    meta: { mimeType: AllowedImageMimeType; sizeBytes: number }
  ) => Record<string, unknown>;
}): Promise<{ ok: true; data: TConfirm } | { ok: false; error: string }> {
  const validationError = validateImageFile(params.file);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  const mimeType = resolveImageMimeType(params.file);
  if (!mimeType) {
    return {
      ok: false,
      error: "Only JPEG, PNG, HEIC, HEIF, and WebP photos are supported.",
    };
  }

  const intentRes = await postJson<{
    photoId?: string;
    uploadKey?: string;
    uploadUrl: string;
    expiresAt: string;
  }>(params.intentUrl, {
    mimeType,
    sizeBytes: params.file.size,
    ...(params.intentExtra ?? {}),
  });

  if (!intentRes.ok) {
    return intentRes;
  }

  const putRes = await putFileToPresignedUrl(
    intentRes.data.uploadUrl,
    params.file,
    mimeType
  );
  if (!putRes.ok) {
    return putRes;
  }

  return postJson<TConfirm>(
    params.confirmUrl,
    params.buildConfirmBody(intentRes.data, {
      mimeType,
      sizeBytes: params.file.size,
    })
  );
}

export async function uploadMemberGalleryPhoto(params: {
  file: File;
  albumEventId: string | null;
}): Promise<{ ok: true; photo: WeddingPhoto } | { ok: false; error: string }> {
  const res = await uploadImageViaPresignedFlow<{ photo: WeddingPhoto }>({
    file: params.file,
    intentUrl: "/api/photos/upload-intent",
    confirmUrl: "/api/photos/confirm",
    intentExtra: { albumEventId: params.albumEventId },
    buildConfirmBody: (intent) => ({ photoId: intent.photoId }),
  });

  if (!res.ok) return res;
  return { ok: true, photo: res.data.photo };
}

export async function uploadPublicGalleryPhoto(params: {
  token: string;
  file: File;
  albumEventId: string | null;
}): Promise<{ ok: true; photo: WeddingPhoto } | { ok: false; error: string }> {
  const encodedToken = encodeURIComponent(params.token);
  const res = await uploadImageViaPresignedFlow<{ photo: WeddingPhoto }>({
    file: params.file,
    intentUrl: `/api/public/gallery/${encodedToken}/upload-intent`,
    confirmUrl: `/api/public/gallery/${encodedToken}/confirm`,
    intentExtra: { albumEventId: params.albumEventId },
    buildConfirmBody: (intent) => ({ photoId: intent.photoId }),
  });

  if (!res.ok) return res;
  return { ok: true, photo: res.data.photo };
}

export async function uploadCoverPhoto(params: {
  file: File;
  targetType: "WEDDING" | "EVENT";
  eventId?: string | null;
}): Promise<{ ok: true; coverDataUrl: string } | { ok: false; error: string }> {
  const res = await uploadImageViaPresignedFlow<{ coverDataUrl: string }>({
    file: params.file,
    intentUrl: "/api/weddings/current/cover/upload-intent",
    confirmUrl: "/api/weddings/current/cover/confirm",
    intentExtra: {
      target: params.targetType,
      eventId: params.eventId ?? null,
    },
    buildConfirmBody: (intent, meta) => ({
      target: params.targetType,
      eventId: params.eventId ?? null,
      uploadKey: intent.uploadKey,
      mimeType: meta.mimeType,
      sizeBytes: meta.sizeBytes,
    }),
  });

  if (!res.ok) return res;
  return { ok: true, coverDataUrl: res.data.coverDataUrl };
}
