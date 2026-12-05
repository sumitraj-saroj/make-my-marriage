import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "EXTERNAL_SERVICE_ERROR"
  | "INTERNAL_ERROR";

export interface ApiErrorDetails {
  subCode?: string;
  fieldErrors?: Record<string, string[]>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: ApiErrorDetails;
  readonly headers?: Record<string, string>;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: ApiErrorDetails,
    headers?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.headers = headers;
  }
}

export const PUBLIC_INVITE_SECURITY_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

export function apiOk<T>(data: T, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(
    { ok: true, data },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...headers,
      },
    }
  );
}

export function apiError(err: unknown, headers?: Record<string, string>) {
  if (err instanceof ApiError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      {
        status: err.status,
        headers: {
          "Cache-Control": "no-store",
          ...headers,
          ...err.headers,
        },
      }
    );
  }

  if (err instanceof z.ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check the highlighted fields and try again.",
          details: {
            fieldErrors: err.flatten().fieldErrors,
          },
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store", ...headers } }
    );
  }

  const message = err instanceof Error ? err.message : "Unexpected error";
  console.error("[apiError]", message);

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong on our end. Please try again.",
      },
    },
    { status: 500, headers: { "Cache-Control": "no-store", ...headers } }
  );
}

/**
 * Parse and Zod-validate a bounded JSON request body.
 */
export async function parseJsonBody<TSchema extends z.ZodTypeAny>(
  request: NextRequest,
  schema: TSchema,
  maxBytes = 8192
): Promise<z.infer<TSchema>> {
  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "Unable to read request body.");
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new ApiError(400, "VALIDATION_ERROR", "Request payload is too large.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "Malformed JSON request body.");
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    throw result.error;
  }
  return result.data;
}

/**
 * Validate Origin and Host headers strictly against APP_BASE_URL on state-changing requests.
 */
export function assertSameOrigin(request: NextRequest): void {
  const appBaseUrl = process.env.APP_BASE_URL?.trim();
  let expectedOrigin = request.nextUrl.origin;
  let expectedHost = request.nextUrl.host;

  if (appBaseUrl) {
    try {
      const parsedBase = new URL(appBaseUrl);
      expectedOrigin = parsedBase.origin;
      expectedHost = parsedBase.host;
    } catch {
      throw new ApiError(500, "INTERNAL_ERROR", "Invalid APP_BASE_URL configuration.");
    }
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    let requestOrigin: string;
    try {
      requestOrigin = new URL(originHeader).origin;
    } catch {
      throw new ApiError(403, "FORBIDDEN", "Invalid request origin.");
    }
    if (requestOrigin !== expectedOrigin) {
      throw new ApiError(403, "FORBIDDEN", "Cross-origin requests are not permitted.");
    }
    return;
  }

  const hostHeader = request.headers.get("host")?.trim();
  if (!hostHeader || hostHeader !== expectedHost) {
    throw new ApiError(403, "FORBIDDEN", "Invalid request host.");
  }
}

/**
 * Return trusted canonical base URL from APP_BASE_URL (never request Host headers).
 */
export function getAppBaseUrl(): string {
  const configured = process.env.APP_BASE_URL?.trim();
  if (!configured) {
    return "http://localhost:3000";
  }
  try {
    return new URL(configured).origin;
  } catch {
    throw new ApiError(500, "INTERNAL_ERROR", "Invalid APP_BASE_URL configuration.");
  }
}

/**
 * Normalize an email address for unique lookup and login matching without stripping Gmail dots.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Validate and convert a 24-hex ObjectId route parameter before querying Mongoose.
 */
export function parseObjectIdParam(id: string, label = "ID"): mongoose.Types.ObjectId {
  const trimmed = id.trim();
  if (!/^[a-fA-F0-9]{24}$/.test(trimmed) || !mongoose.Types.ObjectId.isValid(trimmed)) {
    throw new ApiError(400, "VALIDATION_ERROR", `Invalid ${label}.`);
  }
  return new mongoose.Types.ObjectId(trimmed);
}
