import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WeddingOnboarding } from "@/components/onboarding/WeddingOnboarding";
import { getCurrentAuthContext } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wedding Onboarding | Make My Marriage",
  description:
    "Set up your couple profile, wedding ceremonies, and website style in one calm onboarding studio.",
};

export default async function OnboardingPage() {
  let ctx = null;
  try {
    ctx = await getCurrentAuthContext();
  } catch {
    ctx = null;
  }

  if (ctx?.membership) {
    redirect("/dashboard");
  }

  if (ctx) {
    return <WeddingOnboarding mode="authenticated" user={ctx.user} />;
  }

  return <WeddingOnboarding mode="visitor" />;
}
