import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ApiError } from "@/lib/api/response";
import { createInitialWorkspaceState } from "@/lib/workspace/seed";
import { formatCoupleInitials } from "@/lib/workspace/helpers";
import {
  getPublicGalleryByToken,
  type PublicGalleryPayload,
} from "@/modules/gallery/service";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";
import { PublicGuestGalleryView } from "@/components/public/PublicGuestGalleryView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private Wedding Gallery | Make My Marriage",
  robots: {
    index: false,
    follow: false,
  },
};

function buildDemoGalleryPayload(): PublicGalleryPayload {
  const { wedding, events, photos } = createInitialWorkspaceState();
  return {
    isDemo: true,
    wedding: {
      title: wedding.title,
      coupleInitials: formatCoupleInitials(wedding.groomName, wedding.brideName),
      weddingDate: wedding.weddingDate,
      timeZone: wedding.timeZone,
      location: wedding.location.formattedAddress,
    },
    guestUploadEnabled: wedding.gallery.guestUploadEnabled,
    events: events.map((ev) => ({ id: ev.id, name: ev.name })),
    items: photos.map((p) => ({
      ...p,
      url: p.dataUrl ?? "",
      status: "READY" as const,
    })),
    total: photos.length,
    nextCursor: null,
  };
}

export default async function GuestPublicGalleryPage(props: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await props.params;
  const demoToken = createInitialWorkspaceState().wedding.gallery.shareToken;

  let payload: PublicGalleryPayload | null = null;
  try {
    payload = await getPublicGalleryByToken(token, { limit: 24 });
  } catch (err) {
    if (token === demoToken) {
      payload = buildDemoGalleryPayload();
    } else if (!(err instanceof ApiError && err.status === 404)) {
      payload = null;
    }
  }

  if (!payload && token === demoToken) {
    payload = buildDemoGalleryPayload();
  }

  if (!payload) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials="M & M" />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Private gallery unavailable
          </h1>
          <p className="text-sm text-[#57534E]">
            This private photo gallery link could not be found or has been paused by the couple.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#7C2D36] px-6 py-3 text-sm font-medium text-[#FAF8F5]"
          >
            Go to Home
          </Link>
        </div>
      </main>
    );
  }

  return <PublicGuestGalleryView token={token} initialPayload={payload} />;
}
