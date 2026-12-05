import mongoose from "mongoose";
import { buildPaginationMeta } from "@/lib/api/pagination";
import { ApiError, normalizeEmail, parseObjectIdParam } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/mongoose";
import type { CreateVendorInput, UpdateVendorInput } from "@/lib/validation/vendors";
import { Event } from "@/models/Event";
import { Expense } from "@/models/Expense";
import { Vendor, type VendorDoc } from "@/models/Vendor";
import type { VendorCategory, WeddingVendor } from "@/types/wedding";

export interface VendorListFilters {
  category?: VendorCategory;
  eventId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export function serializeVendorDto(doc: VendorDoc): WeddingVendor {
  return {
    id: doc._id.toString(),
    name: doc.name,
    category: doc.category as VendorCategory,
    contactPerson: doc.contactPerson ?? null,
    phone: doc.phone ?? null,
    email: doc.email ?? null,
    address: doc.address ?? null,
    website: doc.website ?? null,
    agreedCostPaise: doc.agreedCostPaise ?? null,
    eventIds: (doc.eventIds ?? []).map((id) => id.toString()),
    notes: doc.notes ?? "",
    source: doc.source as "MANUAL" | "GOOGLE_PLACES",
    externalPlaceId: doc.externalPlaceId ?? null,
  };
}

function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function validateVendorEventIds(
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

export async function listWeddingVendors(
  weddingId: string,
  filters?: VendorListFilters
) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const query: Record<string, unknown> = { weddingId: wId };

  if (filters?.category) {
    query.category = filters.category;
  }

  if (filters?.eventId) {
    query.eventIds = parseObjectIdParam(filters.eventId, "eventId");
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
    query.$or = [{ name: regex }, { contactPerson: regex }, { address: regex }];
  }

  const page = Math.max(1, filters?.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters?.limit ?? 50));
  const skip = (page - 1) * limit;

  const [total, docs] = await Promise.all([
    Vendor.countDocuments(query),
    Vendor.find(query).sort({ name: 1, _id: 1 }).skip(skip).limit(limit).lean(),
  ]);

  return {
    items: docs.map((doc) => serializeVendorDto(doc as VendorDoc)),
    pagination: buildPaginationMeta(page, limit, total),
  };
}

export async function createWeddingVendor(weddingId: string, input: CreateVendorInput) {
  await connectToDatabase();
  const wId = new mongoose.Types.ObjectId(weddingId);
  const eventObjectIds = await validateVendorEventIds(weddingId, input.eventIds ?? []);

  if (input.externalPlaceId) {
    const existingPlace = await Vendor.exists({
      weddingId: wId,
      externalPlaceId: input.externalPlaceId,
    });
    if (existingPlace) {
      throw new ApiError(
        409,
        "CONFLICT",
        "This vendor is already saved in My Vendors."
      );
    }
  }

  try {
    const doc = await Vendor.create({
      weddingId: wId,
      name: input.name,
      category: input.category,
      contactPerson: input.contactPerson ?? null,
      phone: input.phone ?? null,
      email: input.email ? normalizeEmail(input.email) : null,
      address: input.address ?? null,
      website: input.website ?? null,
      agreedCostPaise: input.agreedCostPaise ?? null,
      eventIds: eventObjectIds,
      notes: input.notes ?? null,
      source: input.source ?? "MANUAL",
      externalPlaceId: input.externalPlaceId ?? null,
    });

    return serializeVendorDto(doc);
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new ApiError(
        409,
        "CONFLICT",
        "This vendor is already saved in My Vendors."
      );
    }
    throw err;
  }
}

export async function getWeddingVendor(weddingId: string, rawVendorId: string) {
  await connectToDatabase();
  const vId = parseObjectIdParam(rawVendorId, "vendorId");
  const doc = await Vendor.findOne({
    _id: vId,
    weddingId: new mongoose.Types.ObjectId(weddingId),
  }).lean();

  if (!doc) {
    throw new ApiError(404, "NOT_FOUND", "Vendor not found.");
  }

  return serializeVendorDto(doc as VendorDoc);
}

export async function updateWeddingVendor(
  weddingId: string,
  rawVendorId: string,
  input: UpdateVendorInput
) {
  await connectToDatabase();
  const vId = parseObjectIdParam(rawVendorId, "vendorId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const updateSet: Record<string, unknown> = {};
  if (input.name !== undefined) updateSet.name = input.name;
  if (input.category !== undefined) updateSet.category = input.category;
  if (input.contactPerson !== undefined) updateSet.contactPerson = input.contactPerson;
  if (input.phone !== undefined) updateSet.phone = input.phone;
  if (input.email !== undefined) {
    updateSet.email = input.email ? normalizeEmail(input.email) : null;
  }
  if (input.address !== undefined) updateSet.address = input.address;
  if (input.website !== undefined) updateSet.website = input.website;
  if (input.agreedCostPaise !== undefined) updateSet.agreedCostPaise = input.agreedCostPaise;
  if (input.eventIds !== undefined) {
    updateSet.eventIds = await validateVendorEventIds(weddingId, input.eventIds);
  }
  if (input.notes !== undefined) updateSet.notes = input.notes;

  const updated = await Vendor.findOneAndUpdate(
    { _id: vId, weddingId: wId },
    { $set: updateSet },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Vendor not found.");
  }

  return serializeVendorDto(updated as VendorDoc);
}

export async function deleteWeddingVendor(weddingId: string, rawVendorId: string) {
  await connectToDatabase();
  const vId = parseObjectIdParam(rawVendorId, "vendorId");
  const wId = new mongoose.Types.ObjectId(weddingId);

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const deleted = await Vendor.findOneAndDelete(
        { _id: vId, weddingId: wId },
        { session: dbSession }
      );
      if (!deleted) {
        throw new ApiError(404, "NOT_FOUND", "Vendor not found.");
      }

      await Expense.updateMany(
        { weddingId: wId, vendorId: vId },
        { $set: { vendorId: null } },
        { session: dbSession }
      );
    });
  } finally {
    await dbSession.endSession();
  }

  return { deleted: true };
}
