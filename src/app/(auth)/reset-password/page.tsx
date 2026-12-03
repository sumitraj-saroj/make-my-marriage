import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password | Make My Marriage",
  description: "Set a new password for your Make My Marriage wedding workspace.",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const resolved = await searchParams;
  return (
    <AuthShell>
      <ResetPasswordForm token={resolved.token ?? ""} />
    </AuthShell>
  );
}
