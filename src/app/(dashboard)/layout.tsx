import React from "react";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { getCurrentAuthContext } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let auth = null;
  try {
    auth = await getCurrentAuthContext();
  } catch {
    auth = null;
  }

  if (auth && !auth.membership) {
    redirect("/create-wedding");
  }

  const serverAuth =
    auth && auth.membership && auth.wedding
      ? {
          user: auth.user,
          membership: auth.membership,
          wedding: auth.wedding,
        }
      : null;

  return <WorkspaceShell serverAuth={serverAuth}>{children}</WorkspaceShell>;
}
