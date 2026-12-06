import type { RsvpStatus, WeddingPhoto } from "@/types/wedding";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_PHOTO_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB per PRD & System Design

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MIME_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

/**
 * Format a compact couple monogram label (e.g. "S & P") from groom and bride names.
 */
export function formatCoupleInitials(groomName: string, brideName: string): string {
  const g = groomName.trim().charAt(0).toUpperCase();
  const b = brideName.trim().charAt(0).toUpperCase();
  if (g && b) return `${g} & ${b}`;
  if (g || b) return g || b;
  return "M & M";
}

/**
 * Validate a strict YYYY-MM-DD calendar date (rejecting impossible dates like 2027-02-31).
 */
export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validate an RSVP status and party count against a guest household cap.
 */
export function validateGuestRsvpInput(
  status: Exclude<RsvpStatus, "PENDING">,
  attendingCount: number,
  maxGuests: number
): string | null {
  if (
    status === "ATTENDING" &&
    (!Number.isInteger(attendingCount) || attendingCount < 1 || attendingCount > maxGuests)
  ) {
    return `Please select a whole number between 1 and ${maxGuests} guests.`;
  }
  return null;
}

const PHOTO_TONE_PALETTES = [
  { toneBg: "#F0E6D2", toneBorder: "rgba(184, 134, 59, 0.45)", toneInk: "#5C4115" },
  { toneBg: "#E9DDD9", toneBorder: "rgba(124, 45, 54, 0.35)", toneInk: "#4A1920" },
  { toneBg: "#E4E7E2", toneBorder: "rgba(87, 83, 78, 0.3)", toneInk: "#18181B" },
];

/**
 * Construct a normalized WeddingPhoto record from an uploaded File and Data URL.
 */
export function createPhotoRecord(params: {
  title: string;
  albumEventId: string | null;
  uploadedByType: "MEMBER" | "GUEST";
  uploadedByLabel: string;
  file: File;
  dataUrl: string;
  paletteIndex: number;
}): WeddingPhoto {
  const tone = PHOTO_TONE_PALETTES[params.paletteIndex % PHOTO_TONE_PALETTES.length];
  return {
    id: createId("pht"),
    title: params.title.trim() || params.file.name.replace(/\.[^.]+$/, ""),
    albumEventId: params.albumEventId,
    uploadedByType: params.uploadedByType,
    uploadedByLabel: params.uploadedByLabel,
    mimeType: params.file.type.toLowerCase(),
    sizeBytes: params.file.size,
    createdAt: new Date().toISOString(),
    dataUrl: params.dataUrl,
    ...tone,
  };
}

/**
 * Validate standard email address syntax.
 */
export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

/**
 * Check whether an optional external URL uses http(s) to block javascript:/data: links.
 */
export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Convert an INR rupee input amount into integer paise.
 */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Normalize a custom wedding website slug to lowercase URL-safe kebab-case.
 */
export function slugifyWebsiteSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Sort events chronologically by start timestamp without mutating the source array.
 */
export function sortEventsChronologically<T extends { startsAt: string }>(
  events: readonly T[]
): T[] {
  return [...events].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
  );
}

/**
 * Resolve a download file extension from an image MIME type.
 */
export function getImageExtensionFromMime(mimeType: string): string {
  return MIME_EXTENSION_MAP[mimeType.toLowerCase()] ?? "jpg";
}

const EXTENSION_MIME_MAP: Record<string, AllowedImageMimeType> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

/**
 * Resolve a normalized V1 image MIME type from File.type or filename extension fallback.
 */
export function resolveImageMimeType(file: File): AllowedImageMimeType | null {
  const rawType = file.type.trim().toLowerCase();
  if (rawType === "image/jpg") return "image/jpeg";
  if (ALLOWED_IMAGE_MIME_TYPES.includes(rawType as AllowedImageMimeType)) {
    return rawType as AllowedImageMimeType;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_MIME_MAP[ext] ?? null;
}

/**
 * Validate an image file against V1 MIME type and 15 MB size limits.
 */
export function validateImageFile(file: File): string | null {
  if (!resolveImageMimeType(file)) {
    return "Only JPEG, PNG, HEIC, HEIF, and WebP photos are supported in V1 (no videos).";
  }
  if (file.size < 1 || file.size > MAX_PHOTO_SIZE_BYTES) {
    return "Photo must be 15 MB or smaller.";
  }
  return null;
}

/**
 * Validate and read an image file as a base64 Data URL for local workspace persistence.
 */
export function readImageFileAsDataUrl(
  file: File
): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  const validationError = validateImageFile(file);
  if (validationError) {
    return Promise.resolve({ ok: false, error: validationError });
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result) {
        resolve({ ok: true, dataUrl: reader.result });
      } else {
        resolve({ ok: false, error: "Could not read image file." });
      }
    };
    reader.onerror = () => {
      resolve({ ok: false, error: "Could not read image file." });
    };
    reader.readAsDataURL(file);
  });
}

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Generate an unpredictable capability token using Web Crypto randomness.
 */
export function createCapabilityToken(length = 24): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    let result = "";
    for (let i = 0; i < length; i += 1) {
      result += alphabet[bytes[i] % alphabet.length];
    }
    return result;
  }
  let fallback = "";
  for (let i = 0; i < length; i += 1) {
    fallback += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return fallback;
}

/**
 * Extract an 11-character YouTube videoId from watch?v=, youtu.be/, live/, or embed/ URLs.
 */
export function parseYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = parsed.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    if (parsed.pathname === "/watch") {
      candidate = parsed.searchParams.get("v");
    } else {
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts[0] === "live" || parts[0] === "embed" || parts[0] === "shorts") {
        candidate = parts[1] ?? null;
      }
    }
  }

  if (!candidate || !/^[A-Za-z0-9_-]{11}$/.test(candidate)) {
    return null;
  }

  return candidate;
}

export function buildWhatsAppShareUrl(
  guestName: string,
  coupleTitle: string,
  inviteUrl: string
): string {
  const text = `Namaste ${guestName}, you are warmly invited to ${coupleTitle}'s wedding celebrations. View your invitation and RSVP here: ${inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatEventDateLabel(isoDate: string, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(isoDate));
}

export function formatEventTimeLabel(isoDate: string, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(isoDate))
    .toUpperCase();
}

export function toLocalDateInputValue(isoDate: string, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(isoDate));
}

export function toLocalTimeInputValue(isoDate: string, timeZone = "Asia/Kolkata"): string {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(isoDate));
  return formatted === "24:00" ? "00:00" : formatted;
}

export interface CsvColumnMapping {
  nameIdx: number;
  emailIdx: number;
  phoneIdx: number;
  maxIdx: number;
}

export interface ParsedGuestCsvRow {
  rowNumber: number;
  name: string;
  email: string | null;
  phone: string | null;
  maxGuests: number;
  error: string | null;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parse CSV text into validated guest import rows with auto-detected or user-mapped columns.
 */
export function parseGuestCsv(
  csvText: string,
  columnMapping?: Partial<CsvColumnMapping>
): {
  headers: string[];
  mapping: CsvColumnMapping;
  rows: ParsedGuestCsvRow[];
  headerError: string | null;
} {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      headers: [],
      mapping: { nameIdx: -1, emailIdx: -1, phoneIdx: -1, maxIdx: -1 },
      rows: [],
      headerError: "Include a header row and at least one guest row.",
    };
  }

  const rawHeaders = splitCsvLine(lines[0]);
  const headers = rawHeaders.map((h) => h.toLowerCase());
  const detected: CsvColumnMapping = {
    nameIdx: headers.findIndex((h) => h.includes("name")),
    emailIdx: headers.findIndex((h) => h.includes("email")),
    phoneIdx: headers.findIndex((h) => h.includes("phone") || h.includes("mobile")),
    maxIdx: headers.findIndex(
      (h) => h.includes("max") || h.includes("guest") || h.includes("count")
    ),
  };

  const mapping: CsvColumnMapping = {
    nameIdx: columnMapping?.nameIdx !== undefined ? columnMapping.nameIdx : detected.nameIdx,
    emailIdx: columnMapping?.emailIdx !== undefined ? columnMapping.emailIdx : detected.emailIdx,
    phoneIdx: columnMapping?.phoneIdx !== undefined ? columnMapping.phoneIdx : detected.phoneIdx,
    maxIdx: columnMapping?.maxIdx !== undefined ? columnMapping.maxIdx : detected.maxIdx,
  };

  if (mapping.nameIdx < 0 || mapping.nameIdx >= rawHeaders.length) {
    return {
      headers: rawHeaders,
      mapping,
      rows: [],
      headerError: 'Map or include a "Name" column (e.g. Name,Email,Phone,Max Guests).',
    };
  }

  const rows: ParsedGuestCsvRow[] = lines.slice(1, 501).map((line, idx) => {
    const cols = splitCsvLine(line);
    const name = (cols[mapping.nameIdx] ?? "").trim();
    const rawEmail =
      mapping.emailIdx >= 0 && mapping.emailIdx < cols.length
        ? (cols[mapping.emailIdx] ?? "").trim()
        : "";
    const rawPhone =
      mapping.phoneIdx >= 0 && mapping.phoneIdx < cols.length
        ? (cols[mapping.phoneIdx] ?? "").trim()
        : "";
    const rawMax =
      mapping.maxIdx >= 0 && mapping.maxIdx < cols.length
        ? (cols[mapping.maxIdx] ?? "").trim()
        : "1";

    let error: string | null = null;
    if (!name) {
      error = "Missing guest name";
    } else if (rawEmail && !isValidEmail(rawEmail)) {
      error = "Invalid email format";
    }

    const parsedMax = rawMax ? Number(rawMax) : 1;
    if (!error && (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 10000)) {
      error = "Max guests must be a whole number >= 1";
    }

    return {
      rowNumber: idx + 2,
      name,
      email: rawEmail || null,
      phone: rawPhone || null,
      maxGuests: Number.isInteger(parsedMax) && parsedMax >= 1 ? parsedMax : 1,
      error,
    };
  });

  return { headers: rawHeaders, mapping, rows, headerError: null };
}
