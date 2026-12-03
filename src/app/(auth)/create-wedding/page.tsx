import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { CreateWeddingForm } from "@/components/auth/CreateWeddingForm";
import { getCurrentAuthContext } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Your Wedding | Make My Marriage",
  description: "Set up your couple profile, wedding date, and city to launch your shared planning workspace.",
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

  return (
    <AuthShell
      badgeText="Step 2 of 2"
      heading="Name your celebration and set the date."
      description="Your wedding workspace becomes the single home for ceremonies, guest RSVPs, family tasks, INR expenses, and private photos."
    >
      <CreateWeddingForm userName={ctx.user.name} />
    </AuthShell>
  );
}
