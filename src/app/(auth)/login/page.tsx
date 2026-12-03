import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { redirectIfAuthenticated } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Log In | Make My Marriage",
  description:
    "Sign in to your Make My Marriage wedding workspace to manage events, family tasks, guests, expenses, and private photos.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>;
}) {
  await redirectIfAuthenticated();

  const resolvedParams = await searchParams;

  return (
    <AuthShell>
      <LoginForm resetSuccess={resolvedParams.reset === "success"} />
    </AuthShell>
  );
}
