import mongoose from "mongoose";
import { ApiError, parseObjectIdParam } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import type { CreateEventInput, UpdateEventInput } from "@/lib/validation/events";
import { deleteR2Object, isR2Configured, signR2KeyOrNull } from "@/lib/storage/r2";
import { Event, type EventDoc } from "@/models/Event";
import { Expense } from "@/models/Expense";
import { Guest } from "@/models/Guest";
import { Photo } from "@/models/Photo";
import { Task } from "@/models/Task";
import { Vendor } from "@/models/Vendor";
import type { WeddingEvent } from "@/types/wedding";

export function serializeEventDto(
  ev: EventDoc,
  coverDataUrl: string | null = null
): WeddingEvent {
  return {
    id: ev._id.toString(),
    name: ev.name,
    type: ev.type,
    startsAt: ev.startsAt.toISOString(),
    endsAt: ev.endsAt ? ev.endsAt.toISOString() : null,
    venueName: ev.venueName ?? "",
    address: ev.address ?? "",
    mapUrl: ev.mapUrl ?? null,
    description: ev.description ?? "",
    dressCode: ev.dressCode ?? "",
    coverDataUrl,
  };
}

export async function serializeEventDtoWithSignedCover(
  ev: EventDoc
): Promise<WeddingEvent> {
  const coverDataUrl = await signR2KeyOrNull(ev.coverPhotoKey);
  return serializeEventDto(ev, coverDataUrl);
}

export async function serializeEventsWithSignedCovers(
  docs: EventDoc[]
): Promise<WeddingEvent[]> {
  return Promise.all(docs.map((doc) => serializeEventDtoWithSignedCover(doc)));
}

export async function listWeddingEvents(weddingId: string): Promise<WeddingEvent[]> {
  await connectToDatabase();
  const docs = await Event.find({
    weddingId: new mongoose.Types.ObjectId(weddingId),
  })
    .sort({ startsAt: 1, _id: 1 })
    .lean();

  return serializeEventsWithSignedCovers(docs as EventDoc[]);
}

export async function createWeddingEvent(
  weddingId: string,
  input: CreateEventInput
): Promise<WeddingEvent> {
  await connectToDatabase();
  const doc = await Event.create({
    weddingId: new mongoose.Types.ObjectId(weddingId),
    name: input.name,
    type: input.type,
    startsAt: new Date(input.startsAt),
    endsAt: input.endsAt ? new Date(input.endsAt) : null,
    venueName: input.venueName ?? null,
    address: input.address ?? null,
    mapUrl: input.mapUrl ?? null,
    description: input.description ?? null,
    dressCode: input.dressCode ?? null,
    coverPhotoKey: null,
  });

  return serializeEventDto(doc);
}

export async function getWeddingEvent(
  weddingId: string,
  rawEventId: string
): Promise<WeddingEvent> {
  await connectToDatabase();
  const eventId = parseObjectIdParam(rawEventId, "eventId");
  const doc = await Event.findOne({
    _id: eventId,
    weddingId: new mongoose.Types.ObjectId(weddingId),
  }).lean();

  if (!doc) {
    throw new ApiError(404, "NOT_FOUND", "Event not found.");
  }

  return serializeEventDtoWithSignedCover(doc as EventDoc);
}

export async function updateWeddingEvent(
  weddingId: string,
  rawEventId: string,
  input: UpdateEventInput
): Promise<WeddingEvent> {
  await connectToDatabase();
  const eventId = parseObjectIdParam(rawEventId, "eventId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const existing = await Event.findOne({ _id: eventId, weddingId: wId }).lean();
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Event not found.");
  }

  const nextStartsAt = input.startsAt ? new Date(input.startsAt) : existing.startsAt;
  const nextEndsAt =
    input.endsAt !== undefined
      ? input.endsAt
        ? new Date(input.endsAt)
        : null
      : existing.endsAt;

  if (nextEndsAt && nextEndsAt.getTime() <= nextStartsAt.getTime()) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "End time must be after start time.",
      { fieldErrors: { endsAt: ["End time must be after start time."] } }
    );
  }

  const updateSet: Record<string, unknown> = {};
  if (input.name !== undefined) updateSet.name = input.name;
  if (input.type !== undefined) updateSet.type = input.type;
  if (input.startsAt !== undefined) updateSet.startsAt = nextStartsAt;
  if (input.endsAt !== undefined) updateSet.endsAt = nextEndsAt;
  if (input.venueName !== undefined) updateSet.venueName = input.venueName;
  if (input.address !== undefined) updateSet.address = input.address;
  if (input.mapUrl !== undefined) updateSet.mapUrl = input.mapUrl;
  if (input.description !== undefined) updateSet.description = input.description;
  if (input.dressCode !== undefined) updateSet.dressCode = input.dressCode;

  const updated = await Event.findOneAndUpdate(
    { _id: eventId, weddingId: wId },
    { $set: updateSet },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Event not found.");
  }

  return serializeEventDtoWithSignedCover(updated as EventDoc);
}

export async function getEventDeleteImpact(weddingId: string, rawEventId: string) {
  await connectToDatabase();
  const eventId = parseObjectIdParam(rawEventId, "eventId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const exists = await Event.exists({ _id: eventId, weddingId: wId });
  if (!exists) {
    throw new ApiError(404, "NOT_FOUND", "Event not found.");
  }

  const [invitedGuestsCount, tasksCount, expensesCount, photosCount, vendorsCount] =
    await Promise.all([
      Guest.countDocuments({ weddingId: wId, invitedEventIds: eventId }),
      Task.countDocuments({ weddingId: wId, eventId }),
      Expense.countDocuments({ weddingId: wId, eventId }),
      Photo.countDocuments({
        weddingId: wId,
        albumEventId: eventId,
        status: { $ne: "DELETED" },
      }),
      Vendor.countDocuments({ weddingId: wId, eventIds: eventId }),
    ]);

  return {
    invitedGuestsCount,
    tasksCount,
    expensesCount,
    photosCount,
    vendorsCount,
  };
}

export async function deleteWeddingEvent(weddingId: string, rawEventId: string) {
  await connectToDatabase();
  const eventId = parseObjectIdParam(rawEventId, "eventId");
  const wId = new mongoose.Types.ObjectId(weddingId);
  let deletedCoverKey: string | null = null;

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const deleted = await Event.findOneAndDelete(
        { _id: eventId, weddingId: wId },
        { session: dbSession }
      );
      if (!deleted) {
        throw new ApiError(404, "NOT_FOUND", "Event not found.");
      }
      deletedCoverKey = deleted.coverPhotoKey ?? null;

      await Promise.all([
        Guest.updateMany(
          { weddingId: wId, invitedEventIds: eventId },
          { $pull: { invitedEventIds: eventId } },
          { session: dbSession }
        ),
        Vendor.updateMany(
          { weddingId: wId, eventIds: eventId },
          { $pull: { eventIds: eventId } },
          { session: dbSession }
        ),
        Task.updateMany(
          { weddingId: wId, eventId },
          { $set: { eventId: null } },
          { session: dbSession }
        ),
        Expense.updateMany(
          { weddingId: wId, eventId },
          { $set: { eventId: null } },
          { session: dbSession }
        ),
        Photo.updateMany(
          { weddingId: wId, albumEventId: eventId },
          { $set: { albumEventId: null } },
          { session: dbSession }
        ),
      ]);
    });
  } finally {
    await dbSession.endSession();
  }

  if (deletedCoverKey && isR2Configured()) {
    await deleteR2Object(deletedCoverKey, { ignoreMissing: true }).catch(() => {});
  }

  return { deleted: true };
}
