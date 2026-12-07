import crypto from "node:crypto";
import mongoose from "mongoose";
import { ApiError, getAppBaseUrl, normalizeEmail, parseObjectIdParam } from "@/lib/api/response";
import { escapeRegex, validateWeddingEventIds } from "@/lib/db/helpers";
import { connectToDatabase } from "@/lib/db/mongoose";
import { generateGalleryShareToken } from "@/lib/security/tokens";
import { buildWhatsAppShareUrl, isValidEmail } from "@/lib/workspace/helpers";
import { createInitialWorkspaceState } from "@/lib/workspace/seed";
import type {
  CreateGuestInput,
  ImportGuestsInput,
  SendBulkInvitesInput,
  SendBulkRemindersInput,
  SubmitPublicRsvpInput,
  UpdateGuestInput,
} from "@/lib/validation/guests";
import { EmailJob } from "@/models/EmailJob";
import { Event, type EventDoc } from "@/models/Event";
import { Guest, type GuestDoc } from "@/models/Guest";
import { Wedding } from "@/models/Wedding";
import {
  buildGuestInvitationEmail,
  EmailProviderError,
  getEmailConfigStatus,
  sendEmailViaResend,
  sendSynchronousEmail,
  type EmailEventSummary,
} from "@/modules/email/resend";
import { serializeEventDto } from "@/modules/event/service";
import type {
  WeddingEvent,
  WeddingGuest,
  WeddingGuestInvitedEventSummary,
} from "@/types/wedding";

export interface PublicGuestInvitePayload {
  isDemo: boolean;
  wedding: {
    title: string;
    groomName: string;
    brideName: string;
    weddingDate: string;
    timeZone: string;
    location: {
      city: string;
      formattedAddress: string;
    };
    websiteSlug: string;
  };
  guest: {
    name: string;
    maxGuests: number;
    rsvp: WeddingGuest["rsvp"];
    version: number;
  };
  invitedEvents: WeddingEvent[];
}

export interface EmailBatchStatusSummary {
  batchId: string;
  total: number;
  pending: number;
  processing: number;
  sent: number;
  failed: number;
  cancelled: number;
  completed: boolean;
}

export type GuestApiDto = Omit<WeddingGuest, "inviteToken"> & {
  invitedEvents: WeddingGuestInvitedEventSummary[];
  version: number;
};

export function serializeGuestDto(
  doc: GuestDoc,
  eventSummaryMap?: Map<string, WeddingGuestInvitedEventSummary>
): GuestApiDto {
  const rawVersion = (doc as GuestDoc & { __v?: number }).__v;
  const invitedEventIds = (doc.invitedEventIds ?? []).map((id) => id.toString());
  const invitedEvents = eventSummaryMap
    ? invitedEventIds
        .map((id) => eventSummaryMap.get(id))
        .filter((ev): ev is WeddingGuestInvitedEventSummary => Boolean(ev))
    : [];

  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email ?? null,
    phone: doc.phone ?? null,
    maxGuests: doc.maxGuests,
    invitedEventIds,
    invitedEvents,
    invitation: {
      sentAt: doc.invitation?.sentAt ? doc.invitation.sentAt.toISOString() : null,
      lastSentAt: doc.invitation?.lastSentAt ? doc.invitation.lastSentAt.toISOString() : null,
      openedAt: doc.invitation?.openedAt ? doc.invitation.openedAt.toISOString() : null,
      lastReminderAt: doc.invitation?.lastReminderAt
        ? doc.invitation.lastReminderAt.toISOString()
        : null,
      reminderCount: doc.invitation?.reminderCount ?? 0,
    },
    rsvp: {
      status: doc.rsvp?.status ?? "PENDING",
      attendingCount: doc.rsvp?.attendingCount ?? 0,
      respondedAt: doc.rsvp?.respondedAt ? doc.rsvp.respondedAt.toISOString() : null,
      updatedAt: doc.rsvp?.updatedAt ? doc.rsvp.updatedAt.toISOString() : null,
    },
    notes: doc.notes ?? "",
    version: typeof rawVersion === "number" ? rawVersion : 0,
  };
}

async function loadInvitedEventSummaryMap(
  weddingId: mongoose.Types.ObjectId,
  rawIds: mongoose.Types.ObjectId[]
): Promise<Map<string, WeddingGuestInvitedEventSummary>> {
  const map = new Map<string, WeddingGuestInvitedEventSummary>();
  if (rawIds.length === 0) return map;
  const uniqueIds = Array.from(new Set(rawIds.map((id) => id.toString()))).map(
    (id) => new mongoose.Types.ObjectId(id)
  );
  const events = await Event.find({ weddingId, _id: { $in: uniqueIds } })
    .sort({ startsAt: 1, _id: 1 })
    .select("_id name startsAt")
    .lean();

  for (const ev of events) {
    const id = ev._id.toString();
    map.set(id, {
      id,
      name: ev.name,
      startsAt: ev.startsAt.toISOString(),
    });
  }
  return map;
}

export async function listWeddingGuests(
  weddingId: string,
  filters?: {
    search?: string;
    rsvpStatus?: string;
    eventId?: string;
    invitationSent?: string;
    page?: number;
    limit?: number;
  }
) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const query: Record<string, unknown> = { weddingId: wId };

  if (
    filters?.rsvpStatus === "PENDING" ||
    filters?.rsvpStatus === "ATTENDING" ||
    filters?.rsvpStatus === "NOT_ATTENDING"
  ) {
    query["rsvp.status"] = filters.rsvpStatus;
  }

  if (filters?.eventId) {
    query.invitedEventIds = parseObjectIdParam(filters.eventId, "eventId");
  }

  if (filters?.invitationSent === "true") {
    query["invitation.sentAt"] = { $ne: null };
  } else if (filters?.invitationSent === "false") {
    query["invitation.sentAt"] = null;
  }

  const trimmedSearch = filters?.search?.trim();
  if (trimmedSearch) {
    if (trimmedSearch.length > 120) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Search query must be 120 characters or fewer."
      );
    }
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    query.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const page = Math.max(1, filters?.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters?.limit ?? 100));
  const skip = (page - 1) * limit;

  const [total, docs] = await Promise.all([
    Guest.countDocuments(query),
    Guest.find(query).sort({ name: 1, _id: 1 }).skip(skip).limit(limit).lean(),
  ]);

  const allInvitedEventIds = docs.flatMap((doc) => doc.invitedEventIds ?? []);
  const eventSummaryMap = await loadInvitedEventSummaryMap(wId, allInvitedEventIds);

  return {
    items: docs.map((doc) => serializeGuestDto(doc as GuestDoc, eventSummaryMap)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getGuestRsvpSummary(weddingId: string) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const [totalInvitations, pending, attending, notAttending, attendingAgg] = await Promise.all([
    Guest.countDocuments({ weddingId: wId }),
    Guest.countDocuments({ weddingId: wId, "rsvp.status": "PENDING" }),
    Guest.countDocuments({ weddingId: wId, "rsvp.status": "ATTENDING" }),
    Guest.countDocuments({ weddingId: wId, "rsvp.status": "NOT_ATTENDING" }),
    Guest.aggregate<{ total: number }>([
      { $match: { weddingId: wId } },
      { $group: { _id: null, total: { $sum: "$rsvp.attendingCount" } } },
    ]),
  ]);

  return {
    totalInvitations,
    pending,
    attending,
    notAttending,
    totalAttendingPeople: attendingAgg[0]?.total ?? 0,
  };
}

export async function createWeddingGuest(weddingId: string, input: CreateGuestInput) {
  await connectToDatabase();
  const eventObjectIds = await validateWeddingEventIds(weddingId, input.invitedEventIds);
  const wId = new mongoose.Types.ObjectId(weddingId);
  const normalizedEmail = input.email ? normalizeEmail(input.email) : null;

  const created = await Guest.create({
    weddingId: wId,
    name: input.name,
    email: input.email ?? null,
    emailNormalized: normalizedEmail,
    phone: input.phone ?? null,
    maxGuests: input.maxGuests,
    invitedEventIds: eventObjectIds,
    inviteToken: generateGalleryShareToken(),
    notes: input.notes ?? null,
  });

  const eventSummaryMap = await loadInvitedEventSummaryMap(wId, eventObjectIds);
  return serializeGuestDto(created, eventSummaryMap);
}

export async function getWeddingGuest(weddingId: string, guestId: string) {
  await connectToDatabase();
  const gId = parseObjectIdParam(guestId, "guestId");
  const wId = new mongoose.Types.ObjectId(weddingId);
  const doc = await Guest.findOne({
    _id: gId,
    weddingId: wId,
  }).lean();

  if (!doc) {
    throw new ApiError(404, "NOT_FOUND", "Guest not found.");
  }

  const eventSummaryMap = await loadInvitedEventSummaryMap(wId, doc.invitedEventIds ?? []);
  return serializeGuestDto(doc as GuestDoc, eventSummaryMap);
}

export async function updateWeddingGuest(
  weddingId: string,
  guestId: string,
  input: UpdateGuestInput
) {
  await connectToDatabase();
  const gId = parseObjectIdParam(guestId, "guestId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const existing = await Guest.findOne({ _id: gId, weddingId: wId }).lean();
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Guest not found.");
  }

  if (input.version !== undefined && existing.__v !== input.version) {
    throw new ApiError(
      409,
      "CONFLICT",
      "This guest record was updated in another tab. Refresh and try again."
    );
  }

  if (
    input.maxGuests !== undefined &&
    existing.rsvp?.status === "ATTENDING" &&
    input.maxGuests < (existing.rsvp.attendingCount ?? 0)
  ) {
    throw new ApiError(
      409,
      "CONFLICT",
      `Cannot lower max guests below ${existing.rsvp.attendingCount} because this guest already RSVP'd for ${existing.rsvp.attendingCount} people.`,
      { subCode: "GUEST_LIMIT_EXCEEDED" }
    );
  }

  const updateSet: Record<string, unknown> = {};
  if (input.name !== undefined) updateSet.name = input.name;
  if (input.email !== undefined) {
    updateSet.email = input.email;
    updateSet.emailNormalized = input.email ? normalizeEmail(input.email) : null;
  }
  if (input.phone !== undefined) updateSet.phone = input.phone;
  if (input.maxGuests !== undefined) updateSet.maxGuests = input.maxGuests;
  if (input.invitedEventIds !== undefined) {
    updateSet.invitedEventIds = await validateWeddingEventIds(weddingId, input.invitedEventIds);
  }
  if (input.notes !== undefined) updateSet.notes = input.notes;

  const filter: Record<string, unknown> = { _id: gId, weddingId: wId };
  if (input.version !== undefined) {
    filter.__v = input.version;
  }
  if (input.maxGuests !== undefined) {
    filter["rsvp.attendingCount"] = { $lte: input.maxGuests };
  }

  const updated = await Guest.findOneAndUpdate(
    filter,
    { $set: updateSet, $inc: { __v: 1 } },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updated) {
    const latest = await Guest.findOne({ _id: gId, weddingId: wId })
      .select("__v rsvp")
      .lean();
    if (
      latest &&
      input.maxGuests !== undefined &&
      (latest.rsvp?.attendingCount ?? 0) > input.maxGuests
    ) {
      throw new ApiError(
        409,
        "CONFLICT",
        `Cannot lower max guests below ${latest.rsvp?.attendingCount} because this guest already RSVP'd for ${latest.rsvp?.attendingCount} people.`,
        { subCode: "GUEST_LIMIT_EXCEEDED" }
      );
    }
    throw new ApiError(
      409,
      "CONFLICT",
      "This guest record was updated in another tab. Refresh and try again.",
      { subCode: "CONCURRENT_MODIFICATION" }
    );
  }

  const eventSummaryMap = await loadInvitedEventSummaryMap(wId, updated.invitedEventIds ?? []);
  return serializeGuestDto(updated as GuestDoc, eventSummaryMap);
}

export async function deleteWeddingGuest(weddingId: string, guestId: string) {
  await connectToDatabase();
  const gId = parseObjectIdParam(guestId, "guestId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const deleted = await Guest.findOneAndDelete({ _id: gId, weddingId: wId }).session(
        dbSession
      );
      if (!deleted) {
        throw new ApiError(404, "NOT_FOUND", "Guest not found.");
      }
      const now = new Date();
      await EmailJob.updateMany(
        { weddingId: wId, guestId: gId, status: "PENDING" },
        { $set: { status: "CANCELLED", finishedAt: now } }
      ).session(dbSession);
    });
  } finally {
    await dbSession.endSession();
  }

  return { deleted: true };
}

export async function importWeddingGuests(weddingId: string, input: ImportGuestsInput) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const eventObjectIds = await validateWeddingEventIds(weddingId, input.defaultEventIds);

  const existingDocs = await Guest.find({
    weddingId: wId,
    emailNormalized: { $ne: null },
  })
    .select("emailNormalized")
    .lean();

  const seenEmails = new Set(
    existingDocs
      .map((doc) => doc.emailNormalized)
      .filter((e): e is string => typeof e === "string" && e.length > 0)
  );

  const docsToInsert: Array<Record<string, unknown>> = [];
  const errors: Array<{ row: number; reason: string }> = [];

  input.rows.forEach((row, index) => {
    const rowNum = index + 1;
    const name = row.name?.trim() ?? "";
    if (!name) {
      errors.push({ row: rowNum, reason: "Missing guest name" });
      return;
    }

    const rawEmail = row.email?.trim() || null;
    if (rawEmail && !isValidEmail(rawEmail)) {
      errors.push({ row: rowNum, reason: `Invalid email (${rawEmail})` });
      return;
    }

    const normalized = rawEmail ? normalizeEmail(rawEmail) : null;
    if (normalized) {
      if (seenEmails.has(normalized)) {
        errors.push({ row: rowNum, reason: `Duplicate email (${rawEmail})` });
        return;
      }
      seenEmails.add(normalized);
    }

    const maxGuests = Number(row.maxGuests ?? 1);
    if (!Number.isInteger(maxGuests) || maxGuests < 1 || maxGuests > 10000) {
      errors.push({ row: rowNum, reason: "Max guests must be between 1 and 10,000" });
      return;
    }

    docsToInsert.push({
      weddingId: wId,
      name,
      email: rawEmail,
      emailNormalized: normalized,
      phone: row.phone?.trim() || null,
      maxGuests,
      invitedEventIds: eventObjectIds,
      inviteToken: generateGalleryShareToken(),
      notes: row.notes?.trim() || "Imported via CSV",
    });
  });

  const inserted = docsToInsert.length > 0 ? await Guest.insertMany(docsToInsert) : [];

  return {
    createdCount: inserted.length,
    skippedCount: errors.length,
    errors,
    guests: inserted.map((doc) => serializeGuestDto(doc as GuestDoc)),
  };
}

export async function getGuestInvitationLink(weddingId: string, guestId: string) {
  await connectToDatabase();
  const gId = parseObjectIdParam(guestId, "guestId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const [wedding, guest] = await Promise.all([
    Wedding.findOne({ _id: wId, deletedAt: null }).select("title").lean(),
    Guest.findOne({ _id: gId, weddingId: wId }).select("name +inviteToken").lean(),
  ]);

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }
  if (!guest || !guest.inviteToken) {
    throw new ApiError(404, "NOT_FOUND", "Guest invitation not found.");
  }

  const invitationUrl = `${getAppBaseUrl()}/invite/${encodeURIComponent(guest.inviteToken)}`;
  const whatsappShareUrl = buildWhatsAppShareUrl(guest.name, wedding.title, invitationUrl);

  return {
    invitationUrl,
    whatsappShareUrl,
  };
}

async function loadGuestEmailContext(weddingId: mongoose.Types.ObjectId, guestId: mongoose.Types.ObjectId) {
  const [wedding, guest] = await Promise.all([
    Wedding.findOne({ _id: weddingId, deletedAt: null })
      .select("title weddingDate timeZone location.formattedAddress location.city")
      .lean(),
    Guest.findOne({ _id: guestId, weddingId }).select("+inviteToken").lean(),
  ]);

  if (!wedding) {
    throw new ApiError(404, "NOT_FOUND", "Wedding workspace not found.");
  }
  if (!guest) {
    throw new ApiError(404, "NOT_FOUND", "Guest not found.");
  }

  const invitedEventIds = guest.invitedEventIds ?? [];
  const events =
    invitedEventIds.length > 0
      ? await Event.find({ weddingId, _id: { $in: invitedEventIds } })
          .sort({ startsAt: 1, _id: 1 })
          .lean()
      : [];

  const invitedEvents: EmailEventSummary[] = events.map((ev) => ({
    name: ev.name,
    startsAt: ev.startsAt.toISOString(),
    venueName: ev.venueName ?? wedding.location.city ?? wedding.location.formattedAddress,
    address: ev.address ?? "",
    dressCode: ev.dressCode ?? "",
  }));

  return { wedding, guest, invitedEvents };
}

async function sendSingleGuestEmail(
  weddingId: string,
  guestId: string,
  kind: "GUEST_INVITE" | "RSVP_REMINDER"
) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const gId = parseObjectIdParam(guestId, "guestId");

  const { wedding, guest, invitedEvents } = await loadGuestEmailContext(wId, gId);
  if (!guest.email) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      kind === "GUEST_INVITE"
        ? "This guest does not have an email address. Share their WhatsApp or private invite link instead."
        : "This guest does not have an email address."
    );
  }
  if (kind === "RSVP_REMINDER" && guest.rsvp?.status !== "PENDING") {
    throw new ApiError(
      409,
      "CONFLICT",
      "RSVP reminders are only sent to guests whose status is Pending."
    );
  }

  const emailPayload = buildGuestInvitationEmail(
    {
      toEmail: guest.email,
      guestName: guest.name,
      maxGuests: guest.maxGuests,
      inviteToken: guest.inviteToken,
      weddingTitle: wedding.title,
      weddingDate: wedding.weddingDate,
      weddingTimeZone: wedding.timeZone,
      weddingLocation: wedding.location.formattedAddress,
      invitedEvents,
    },
    kind
  );

  await sendSynchronousEmail({
    to: guest.email,
    subject: emailPayload.subject,
    html: emailPayload.html,
    text: emailPayload.text,
  });

  const now = new Date();
  const updateOps =
    kind === "GUEST_INVITE"
      ? {
          $set: {
            "invitation.lastSentAt": now,
            ...(guest.invitation?.sentAt ? {} : { "invitation.sentAt": now }),
          },
        }
      : {
          $set: { "invitation.lastReminderAt": now },
          $inc: { "invitation.reminderCount": 1 },
        };

  const updated = await Guest.findOneAndUpdate({ _id: gId, weddingId: wId }, updateOps, {
    returnDocument: "after",
  }).lean();

  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Guest not found.");
  }

  return {
    guest: serializeGuestDto(updated as GuestDoc),
    sentAt: (updated.invitation?.sentAt ?? now).toISOString(),
    lastSentAt: (updated.invitation?.lastSentAt ?? now).toISOString(),
    lastReminderAt: updated.invitation?.lastReminderAt
      ? updated.invitation.lastReminderAt.toISOString()
      : null,
    reminderCount: updated.invitation?.reminderCount ?? 0,
  };
}

export async function sendSingleGuestInvite(weddingId: string, guestId: string) {
  return sendSingleGuestEmail(weddingId, guestId, "GUEST_INVITE");
}

export async function sendSingleGuestReminder(weddingId: string, guestId: string) {
  return sendSingleGuestEmail(weddingId, guestId, "RSVP_REMINDER");
}

async function enqueueBulkGuestEmails(
  weddingId: string,
  kind: "GUEST_INVITE" | "RSVP_REMINDER",
  query: Record<string, unknown>
) {
  const emailConfig = getEmailConfigStatus();
  if (!emailConfig.configured) {
    throw new ApiError(
      503,
      "EXTERNAL_SERVICE_ERROR",
      "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM in your environment.",
      { subCode: "EMAIL_NOT_CONFIGURED" }
    );
  }

  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const candidates = await Guest.find({ ...query, weddingId: wId }).select("_id email").lean();
  const withEmail = candidates.filter((g) => Boolean(g.email));
  const skippedNoEmailCount = candidates.length - withEmail.length;

  const batchId = crypto.randomUUID();
  if (withEmail.length > 0) {
    const now = new Date();
    await EmailJob.insertMany(
      withEmail.map((g) => ({
        weddingId: wId,
        guestId: g._id,
        toEmail: normalizeEmail(g.email as string),
        type: kind,
        batchId,
        idempotencyKey: `${g._id.toString()}:${kind}:${batchId}`,
        status: "PENDING" as const,
        attempts: 0,
        maxAttempts: 3,
        nextAttemptAt: now,
      }))
    );
  }

  return {
    batchId,
    queuedCount: withEmail.length,
    skippedNoEmailCount,
  };
}

export async function enqueueBulkInvites(weddingId: string, input: SendBulkInvitesInput) {
  const query: Record<string, unknown> = {};
  if (input.scope === "SELECTED" && input.guestIds) {
    query._id = { $in: input.guestIds.map((id) => parseObjectIdParam(id, "guestId")) };
  } else {
    query["invitation.sentAt"] = null;
  }
  return enqueueBulkGuestEmails(weddingId, "GUEST_INVITE", query);
}

export async function enqueueBulkReminders(weddingId: string, input: SendBulkRemindersInput) {
  const query: Record<string, unknown> = {
    "rsvp.status": "PENDING",
  };
  if (input.scope === "SELECTED" && input.guestIds) {
    query._id = { $in: input.guestIds.map((id) => parseObjectIdParam(id, "guestId")) };
  }
  return enqueueBulkGuestEmails(weddingId, "RSVP_REMINDER", query);
}

export async function getEmailBatchStatus(
  weddingId: string,
  batchId: string
): Promise<EmailBatchStatusSummary> {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const grouped = await EmailJob.aggregate<{ _id: string; count: number }>([
    { $match: { weddingId: wId, batchId } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  if (grouped.length === 0) {
    throw new ApiError(404, "NOT_FOUND", "Email batch not found.");
  }

  const counts: Record<string, number> = {};
  for (const row of grouped) {
    counts[row._id] = row.count;
  }

  const pending = counts.PENDING ?? 0;
  const processing = counts.PROCESSING ?? 0;
  const sent = counts.SENT ?? 0;
  const failed = counts.FAILED ?? 0;
  const cancelled = counts.CANCELLED ?? 0;
  const total = pending + processing + sent + failed + cancelled;

  return {
    batchId,
    total,
    pending,
    processing,
    sent,
    failed,
    cancelled,
    completed: pending === 0 && processing === 0,
  };
}

export async function retryFailedEmailBatch(weddingId: string, batchId: string) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const now = new Date();

  const res = await EmailJob.updateMany(
    { weddingId: wId, batchId, status: "FAILED" },
    {
      $set: {
        status: "PENDING",
        attempts: 0,
        nextAttemptAt: now,
        finishedAt: null,
        errorMessage: null,
        lockedAt: null,
        lockId: null,
      },
    }
  );

  return {
    requeuedCount: res.modifiedCount ?? 0,
  };
}

export async function processDueEmailJobs(batchLimit = 25) {
  if (!getEmailConfigStatus().configured) {
    return { claimed: 0, sent: 0, retried: 0, failed: 0 };
  }

  await connectToDatabase();
  const now = new Date();
  const staleCutoff = new Date(now.getTime() - 10 * 60 * 1000);

  // Reclaim stale PROCESSING locks if a previous cron run terminated mid-batch
  await EmailJob.updateMany(
    { status: "PROCESSING", lockedAt: { $lt: staleCutoff } },
    { $set: { status: "PENDING", lockedAt: null, lockId: null } }
  );

  const lockId = crypto.randomUUID();
  let claimed = 0;
  let sent = 0;
  let retried = 0;
  let failed = 0;

  for (let i = 0; i < batchLimit; i++) {
    const job = await EmailJob.findOneAndUpdate(
      { status: "PENDING", nextAttemptAt: { $lte: now } },
      {
        $set: {
          status: "PROCESSING",
          lockedAt: now,
          lockId,
          lastAttemptAt: now,
        },
        $inc: { attempts: 1 },
      },
      {
        sort: { nextAttemptAt: 1, createdAt: 1 },
        returnDocument: "after",
      }
    ).lean();

    if (!job) break;
    claimed += 1;

    try {
      const { wedding, guest, invitedEvents } = await loadGuestEmailContext(
        job.weddingId,
        job.guestId
      );
      if (!guest.email) {
        await EmailJob.updateOne(
          { _id: job._id, status: "PROCESSING", lockId },
          {
            $set: {
              status: "CANCELLED",
              finishedAt: new Date(),
              lockedAt: null,
              lockId: null,
              errorMessage: "Guest email address is missing.",
            },
          }
        );
        continue;
      }

      const payload = buildGuestInvitationEmail(
        {
          toEmail: job.toEmail,
          guestName: guest.name,
          maxGuests: guest.maxGuests,
          inviteToken: guest.inviteToken,
          weddingTitle: wedding.title,
          weddingDate: wedding.weddingDate,
          weddingTimeZone: wedding.timeZone,
          weddingLocation: wedding.location.formattedAddress,
          invitedEvents,
        },
        job.type
      );

      const { providerMessageId } = await sendEmailViaResend({
        to: job.toEmail,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        idempotencyKey: job.idempotencyKey,
      });

      const deliveredAt = new Date();
      const markedSent = await EmailJob.updateOne(
        { _id: job._id, status: "PROCESSING", lockId },
        {
          $set: {
            status: "SENT",
            sentAt: deliveredAt,
            finishedAt: deliveredAt,
            providerMessageId,
            errorMessage: null,
            lockedAt: null,
            lockId: null,
          },
        }
      );
      if (markedSent.modifiedCount === 0) {
        continue;
      }

      if (job.type === "GUEST_INVITE") {
        await Guest.updateOne(
          { _id: job.guestId, weddingId: job.weddingId },
          {
            $set: {
              "invitation.lastSentAt": deliveredAt,
              ...(guest.invitation?.sentAt ? {} : { "invitation.sentAt": deliveredAt }),
            },
          }
        );
      } else {
        await Guest.updateOne(
          { _id: job.guestId, weddingId: job.weddingId },
          {
            $set: { "invitation.lastReminderAt": deliveredAt },
            $inc: { "invitation.reminderCount": 1 },
          }
        );
      }

      sent += 1;
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        await EmailJob.updateOne(
          { _id: job._id, status: "PROCESSING", lockId },
          {
            $set: {
              status: "CANCELLED",
              finishedAt: new Date(),
              errorMessage: err.message,
              lockedAt: null,
              lockId: null,
            },
          }
        );
        continue;
      }

      const message =
        err instanceof EmailProviderError || err instanceof Error
          ? err.message.slice(0, 950)
          : "Unknown email delivery failure";
      const exhausted = job.attempts >= job.maxAttempts;
      const attemptTime = Date.now();
      const backoffMs = job.attempts <= 1 ? 5 * 60 * 1000 : 30 * 60 * 1000;

      await EmailJob.updateOne(
        { _id: job._id, status: "PROCESSING", lockId },
        {
          $set: {
            status: exhausted ? "FAILED" : "PENDING",
            nextAttemptAt: new Date(attemptTime + backoffMs),
            finishedAt: exhausted ? new Date(attemptTime) : null,
            errorMessage: message,
            lockedAt: null,
            lockId: null,
          },
        }
      );

      if (exhausted) {
        failed += 1;
      } else {
        retried += 1;
      }
    }
  }

  return { claimed, sent, retried, failed };
}

export async function getPublicGuestInviteByToken(
  rawToken: string,
  options?: { markOpened?: boolean }
): Promise<PublicGuestInvitePayload | null> {
  const token = rawToken.trim();
  if (!token) return null;

  try {
    await connectToDatabase();
    const guest = await Guest.findOne({ inviteToken: token }).lean();
    if (guest) {
      const wedding = await Wedding.findOne({
        _id: guest.weddingId,
        deletedAt: null,
      })
        .select("title groomName brideName weddingDate timeZone location website.slug")
        .lean();

      if (!wedding) {
        return null;
      }

      if (options?.markOpened !== false && !guest.invitation?.openedAt) {
        await Guest.updateOne(
          { _id: guest._id, "invitation.openedAt": null },
          { $set: { "invitation.openedAt": new Date() } }
        );
      }

      const invitedEventIds = guest.invitedEventIds ?? [];
      const eventDocs =
        invitedEventIds.length > 0
          ? await Event.find({
              weddingId: guest.weddingId,
              _id: { $in: invitedEventIds },
            })
              .sort({ startsAt: 1, _id: 1 })
              .lean()
          : [];

      return {
        isDemo: false,
        wedding: {
          title: wedding.title,
          groomName: wedding.groomName,
          brideName: wedding.brideName,
          weddingDate: wedding.weddingDate,
          timeZone: wedding.timeZone,
          location: {
            city: wedding.location.city ?? wedding.location.formattedAddress,
            formattedAddress: wedding.location.formattedAddress,
          },
          websiteSlug: wedding.website.slug,
        },
        guest: {
          name: guest.name,
          maxGuests: guest.maxGuests,
          rsvp: {
            status: guest.rsvp?.status ?? "PENDING",
            attendingCount: guest.rsvp?.attendingCount ?? 0,
            respondedAt: guest.rsvp?.respondedAt ? guest.rsvp.respondedAt.toISOString() : null,
            updatedAt: guest.rsvp?.updatedAt ? guest.rsvp.updatedAt.toISOString() : null,
          },
          version: guest.__v ?? 0,
        },
        invitedEvents: eventDocs.map((ev) => serializeEventDto(ev as EventDoc)),
      };
    }
  } catch {
    // Allow static/demo fallback if MongoDB is unavailable during local demo preview
  }

  const demoSeed = createInitialWorkspaceState();
  const demoGuest = demoSeed.guests.find((g) => g.inviteToken === token);
  if (!demoGuest) {
    return null;
  }

  const allowedSet = new Set(demoGuest.invitedEventIds);
  return {
    isDemo: true,
    wedding: {
      title: demoSeed.wedding.title,
      groomName: demoSeed.wedding.groomName,
      brideName: demoSeed.wedding.brideName,
      weddingDate: demoSeed.wedding.weddingDate,
      timeZone: demoSeed.wedding.timeZone,
      location: {
        city: demoSeed.wedding.location.city,
        formattedAddress: demoSeed.wedding.location.formattedAddress,
      },
      websiteSlug: demoSeed.wedding.website.slug,
    },
    guest: {
      name: demoGuest.name,
      maxGuests: demoGuest.maxGuests,
      rsvp: demoGuest.rsvp,
      version: 0,
    },
    invitedEvents: demoSeed.events.filter((ev) => allowedSet.has(ev.id)),
  };
}

export async function submitPublicGuestRsvp(
  rawToken: string,
  input: SubmitPublicRsvpInput
) {
  const token = rawToken.trim();
  if (!token) {
    throw new ApiError(404, "NOT_FOUND", "Invitation link not found.");
  }

  await connectToDatabase();
  const existing = await Guest.findOne({ inviteToken: token }).lean();
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Invitation link not found.");
  }

  const weddingExists = await Wedding.exists({
    _id: existing.weddingId,
    deletedAt: null,
  });
  if (!weddingExists) {
    throw new ApiError(404, "NOT_FOUND", "Invitation link not found.");
  }

  const normalizedCount = input.status === "ATTENDING" ? input.attendingCount : 0;
  if (input.status === "ATTENDING" && (normalizedCount < 1 || normalizedCount > existing.maxGuests)) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `Please select between 1 and ${existing.maxGuests} guests.`,
      { subCode: "GUEST_LIMIT_EXCEEDED" }
    );
  }

  // Idempotent repeat submission check per API_DESIGN.md §11
  if (
    existing.rsvp?.status === input.status &&
    existing.rsvp?.attendingCount === normalizedCount &&
    existing.maxGuests >= normalizedCount
  ) {
    return {
      rsvp: {
        status: existing.rsvp.status,
        attendingCount: existing.rsvp.attendingCount,
        respondedAt: existing.rsvp.respondedAt ? existing.rsvp.respondedAt.toISOString() : null,
        updatedAt: existing.rsvp.updatedAt ? existing.rsvp.updatedAt.toISOString() : null,
      },
      version: existing.__v ?? 0,
    };
  }

  const now = new Date();
  const filter: Record<string, unknown> = {
    _id: existing._id,
    __v: input.version,
    maxGuests: { $gte: normalizedCount },
  };

  const updated = await Guest.findOneAndUpdate(
    filter,
    {
      $set: {
        "rsvp.status": input.status,
        "rsvp.attendingCount": normalizedCount,
        "rsvp.updatedAt": now,
        ...(existing.rsvp?.respondedAt ? {} : { "rsvp.respondedAt": now }),
      },
      $inc: { __v: 1 },
    },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updated) {
    const fresh = await Guest.findById(existing._id).select("__v maxGuests").lean();
    if (!fresh) {
      throw new ApiError(404, "NOT_FOUND", "Invitation link not found.");
    }
    if (input.status === "ATTENDING" && normalizedCount > fresh.maxGuests) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        `Please select between 1 and ${fresh.maxGuests} guests.`,
        { subCode: "GUEST_LIMIT_EXCEEDED" }
      );
    }
    throw new ApiError(
      409,
      "CONFLICT",
      "Your invitation limit or RSVP changed while submitting. Please reload and try again.",
      { subCode: "PARTY_SIZE_CHANGED" }
    );
  }

  return {
    rsvp: {
      status: updated.rsvp?.status ?? input.status,
      attendingCount: updated.rsvp?.attendingCount ?? normalizedCount,
      respondedAt: updated.rsvp?.respondedAt ? updated.rsvp.respondedAt.toISOString() : now.toISOString(),
      updatedAt: updated.rsvp?.updatedAt ? updated.rsvp.updatedAt.toISOString() : now.toISOString(),
    },
    version: updated.__v ?? 0,
  };
}
