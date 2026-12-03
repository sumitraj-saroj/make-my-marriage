import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { redirectIfAuthenticated } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign Up | Make My Marriage",
  description:
    "Create your Make My Marriage account and set up a calm, shared planning workspace for your Indian wedding.",
};

export default async function SignupPage() {
  await redirectIfAuthenticated();

  return (
    <AuthShell
      badgeText="Start Planning"
      heading="Begin your wedding workspace in minutes."
      description="Create your account first, then set up your wedding details and invite your partner, parents, and family coordinators."
    >
      <SignupForm />
    </AuthShell>
  );
}
