import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const conn = await connectToDatabase();
    if (!conn.connection.db) {
      throw new Error("Database handle not initialized.");
    }
    await conn.connection.db.admin().ping();
    return NextResponse.json(
      { ok: true, data: { status: "healthy", db: "connected" } },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[health] Database check failed:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Database connection unavailable.",
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
