import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WeddingOnboarding } from "@/components/onboarding/WeddingOnboarding";
import { getCurrentAuthContext } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Your Wedding | Make My Marriage",
  description:
    "Set up your couple profile, starter rituals, and website theme to launch your shared planning workspace.",
};

export default async function CreateWeddingPage() {
  let ctx = null;
  try {
    ctx = await getCurrentAuthContext();
  } catch {
    redirect("/login");
  }

  if (!ctx) {
    redirect("/login");
  }

  if (ctx.membership) {
    redirect("/dashboard");
  }

  return <WeddingOnboarding mode="authenticated" user={ctx.user} />;
}
