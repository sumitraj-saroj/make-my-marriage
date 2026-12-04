import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentAuthContext } from "@/lib/security/session";
import { getPublicWebsiteBySlug } from "@/modules/website/service";
import { JharokhaMonogram } from "@/components/landing/ArchMotif";
import { PublicWeddingWebsiteView } from "@/components/public/PublicWeddingWebsiteView";

export const dynamic = "force-dynamic";

async function resolvePublicWebsite(slug: string) {
  let authWeddingId: string | null = null;
  try {
    const auth = await getCurrentAuthContext();
    authWeddingId = auth?.wedding?.id ?? null;
  } catch {
    authWeddingId = null;
  }

  return getPublicWebsiteBySlug(slug, {
    allowDraftForWeddingId: authWeddingId,
  });
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const result = await resolvePublicWebsite(slug);

  if (result.kind === "NOT_FOUND") {
    return {
      title: "Wedding Website Not Found | Make My Marriage",
      robots: { index: false, follow: false },
    };
  }

  if (result.isDraftPreview) {
    return {
      title: `${result.wedding.title} (Draft Preview) | Make My Marriage`,
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${result.wedding.title} | Make My Marriage`,
  };
}

export default async function PublicWeddingWebsitePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const result = await resolvePublicWebsite(slug);

  if (result.kind === "NOT_FOUND") {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center space-y-4">
          <JharokhaMonogram initials="M & M" />
          <h1 className="font-serif text-3xl font-medium text-[#18181B]">
            Wedding website not found
          </h1>
          <p className="text-sm text-[#57534E]">
            Please check the wedding link shared by your family, or return to the sample workspace.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#7C2D36] px-6 py-3 text-sm font-medium text-[#FAF8F5]"
          >
            Back to Make My Marriage
          </Link>
        </div>
      </main>
    );
  }

  return (
    <PublicWeddingWebsiteView
      initialWedding={result.wedding}
      initialEvents={result.events}
      initialPhotos={result.photos}
      isDemo={result.isDemo}
      isDraftPreview={result.isDraftPreview}
    />
  );
}
