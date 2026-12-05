import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getPublicGuestInviteByToken } from "@/modules/guest/service";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";
import { PublicGuestInviteView } from "@/components/public/PublicGuestInviteView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Personal Wedding Invitation | Make My Marriage",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function GuestPrivateInvitePage(props: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await props.params;
  const payload = await getPublicGuestInviteByToken(token, { markOpened: true });

  if (!payload) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials="M & M" />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Invitation link unavailable
          </h1>
          <p className="text-sm text-[#57534E]">
            We could not find this private wedding invitation link. Please ask the couple or family for an updated link.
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

  return <PublicGuestInviteView token={token} initialPayload={payload} />;
}
