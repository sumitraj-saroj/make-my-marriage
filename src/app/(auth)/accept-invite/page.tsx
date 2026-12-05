import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { AcceptInviteForm, type InvitePreviewData } from "@/components/auth/AcceptInviteForm";
import { ApiError } from "@/lib/api/response";
import { getCurrentAuthContext } from "@/lib/security/session";
import { previewMemberInvite } from "@/modules/membership/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Accept Family Invitation | Make My Marriage",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const resolved = await searchParams;
  const token = resolved.token?.trim() ?? "";

  let preview: InvitePreviewData | null = null;
  let previewError: string | null = null;

  if (!token) {
    previewError = "This invitation link is missing its token. Please open the full link from your email.";
  } else {
    try {
      preview = await previewMemberInvite(token);
    } catch (err) {
      previewError =
        err instanceof ApiError
          ? err.message
          : "This invitation link is invalid or has expired.";
    }
  }

  let currentUserEmail: string | null = null;
  let currentUserHasWedding = false;
  try {
    const auth = await getCurrentAuthContext();
    if (auth) {
      currentUserEmail = auth.user.email;
      currentUserHasWedding = Boolean(auth.membership);
    }
  } catch {
    currentUserEmail = null;
  }

  return (
    <AuthShell
      badgeText="Family Collaboration"
      heading="Plan the celebrations together."
      description="Join your family's shared wedding workspace to coordinate rituals, tasks, guests, expenses, and vendors."
    >
      {preview ? (
        <AcceptInviteForm
          token={token}
          preview={preview}
          currentUserEmail={currentUserEmail}
          currentUserHasWedding={currentUserHasWedding}
        />
      ) : (
        <div className="w-full max-w-[440px] rounded-2xl border border-[#E7E2DA] bg-white p-6 md:p-9 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)] space-y-4">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#FDF4F4] border border-[#B85C5A]/40 text-[#9E3434]">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h1 className="font-serif text-[30px] leading-[1.1] font-medium text-[#18181B]">
            Invitation unavailable
          </h1>
          <p className="text-sm leading-relaxed text-[#57534E]">{previewError}</p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="min-h-[42px] inline-flex items-center justify-center rounded-full bg-[#7C2D36] hover:bg-[#63222A] px-5 text-sm font-medium text-[#FAF8F5]"
            >
              Go to Log In
            </Link>
            <Link
              href="/"
              className="min-h-[42px] inline-flex items-center justify-center rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-5 text-sm font-medium text-[#18181B]"
            >
              Back Home
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
