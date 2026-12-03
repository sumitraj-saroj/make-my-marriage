export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
] as const;

export const MAX_PHOTO_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB per PRD & System Design

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createCapabilityToken(length = 12): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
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
 * Parse CSV text into validated guest import rows (Name, Email, Phone, Max Guests).
 */
export function parseGuestCsv(csvText: string): {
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
      rows: [],
      headerError: "Include a header row and at least one guest row.",
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const nameIdx = headers.findIndex((h) => h.includes("name"));
  const emailIdx = headers.findIndex((h) => h.includes("email"));
  const phoneIdx = headers.findIndex((h) => h.includes("phone") || h.includes("mobile"));
  const maxIdx = headers.findIndex((h) => h.includes("max") || h.includes("guest") || h.includes("count"));

  if (nameIdx === -1) {
    return {
      rows: [],
      headerError: 'CSV header must include a "Name" column (e.g. Name,Email,Phone,Max Guests).',
    };
  }

  const rows: ParsedGuestCsvRow[] = lines.slice(1, 501).map((line, idx) => {
    const cols = splitCsvLine(line);
    const name = (cols[nameIdx] ?? "").trim();
    const rawEmail = emailIdx >= 0 ? (cols[emailIdx] ?? "").trim() : "";
    const rawPhone = phoneIdx >= 0 ? (cols[phoneIdx] ?? "").trim() : "";
    const rawMax = maxIdx >= 0 ? (cols[maxIdx] ?? "").trim() : "1";

    let error: string | null = null;
    if (!name) {
      error = "Missing guest name";
    } else if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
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

  return { rows, headerError: null };
}
