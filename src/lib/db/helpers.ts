import mongoose from "mongoose";
import { ApiError, parseObjectIdParam } from "@/lib/api/response";
import { Event } from "@/models/Event";

/**
 * Escape user-supplied text for safe literal MongoDB RegExp matching.
 */
export function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Validate that every supplied ceremony ID belongs to the target wedding,
 * deduplicating while preserving order.
 */
export async function validateWeddingEventIds(
  weddingId: string,
  eventIds: string[]
): Promise<mongoose.Types.ObjectId[]> {
  if (eventIds.length === 0) return [];
  const uniqueIds = Array.from(new Set(eventIds));
  const objectIds = uniqueIds.map((id) => parseObjectIdParam(id, "eventId"));
  const wId = new mongoose.Types.ObjectId(weddingId);

  const count = await Event.countDocuments({
    _id: { $in: objectIds },
    weddingId: wId,
  });

  if (count !== objectIds.length) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "One or more selected ceremonies do not belong to this wedding."
    );
  }

  return objectIds;
}
