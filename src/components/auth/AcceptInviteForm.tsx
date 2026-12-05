"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace/store";
import type { MemberRole } from "@/types/wedding";

export interface InvitePreviewData {
  weddingTitle: string;
  weddingDate: string;
  weddingLocation: string;
  email: string;
  role: MemberRole;
  requiresSignup: boolean;
  expiresAt: string;
}

interface AcceptInviteFormProps {
  token: string;
  preview: InvitePreviewData;
  currentUserEmail: string | null;
  currentUserHasWedding: boolean;
}

interface PasswordFieldProps {
  id: string;
  label: string;
  autoComplete: string;
  placeholder: string;
  value: string;
  showPassword: boolean;
  onChange: (value: string) => void;
  onToggleVisibility: () => void;
  rightSlot?: React.ReactNode;
}

function PasswordField({
  id,
  label,
  autoComplete,
  placeholder,
  value,
  showPassword,
  onChange,
  onToggleVisibility,
  rightSlot,
}: PasswordFieldProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="block text-[13px] font-medium text-[#18181B]">
          {label}
        </label>
        {rightSlot}
      </div>
      <div className="relative mt-2">
        <input
          id={id}
          type={showPassword ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 pl-4 pr-11 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
        />
        <button
          type="button"
          onClick={onToggleVisibility}
          aria-label={showPassword ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#57534E] hover:text-[#18181B] cursor-pointer"
        >
          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export function AcceptInviteForm({
  token,
  preview,
  currentUserEmail,
  currentUserHasWedding,
}: AcceptInviteFormProps) {
  const router = useRouter();
  const { refreshAuth, logout } = useWorkspace();

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const normalizedInviteEmail = preview.email.trim().toLowerCase();
  const normalizedCurrentEmail = currentUserEmail?.trim().toLowerCase() ?? null;
  const isLoggedInSameEmail =
    normalizedCurrentEmail !== null && normalizedCurrentEmail === normalizedInviteEmail;
  const isLoggedInDifferentEmail =
    normalizedCurrentEmail !== null && normalizedCurrentEmail !== normalizedInviteEmail;

  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${preview.weddingDate}T00:00:00Z`));
    } catch {
      return preview.weddingDate;
    }
  })();

  async function handleLogoutToSwitch() {
    if (loggingOut) return;
    setLoggingOut(true);
    await logout();
    router.refresh();
    setLoggingOut(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (preview.requiresSignup) {
      if (name.trim().length < 2) {
        setError("Please enter your full name (at least 2 characters).");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
    } else if (!isLoggedInSameEmail && !password) {
      setError("Please enter your account password to join this wedding.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/members/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          ...(preview.requiresSignup ? { name: name.trim(), password } : {}),
          ...(!preview.requiresSignup && !isLoggedInSameEmail ? { password } : {}),
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.ok) {
        setError(payload?.error?.message || "Unable to accept this invitation.");
        setSubmitting(false);
        return;
      }

      await refreshAuth();
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to reach the server right now. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-[460px] rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-7 md:p-9 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)]">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8863B]/45 bg-[#FAF8F5] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C2D36]">
          {preview.role === "ADMIN" ? (
            <Crown className="w-3.5 h-3.5 text-[#B8863B]" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-[#B8863B]" />
          )}
          Invited as Wedding {preview.role === "ADMIN" ? "Admin" : "Manager"}
        </span>

        <h1 className="mt-4 font-serif text-[30px] md:text-[36px] leading-[1.08] tracking-[-0.015em] font-medium text-[#18181B]">
          Join {preview.weddingTitle}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#57534E]">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-[#B8863B]" />
            {formattedDate}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#B8863B]" />
            {preview.weddingLocation}
          </span>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 py-3 text-xs text-[#57534E]">
        Invitation for <strong className="text-[#18181B]">{preview.email}</strong>
      </div>

      {isLoggedInDifferentEmail ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-[#B8863B]/45 bg-[#FAF8F5] p-4 text-xs leading-relaxed text-[#44403C]">
            You are currently signed in as{" "}
            <strong className="text-[#18181B]">{currentUserEmail}</strong>. Log out first to accept this invitation for{" "}
            <strong className="text-[#18181B]">{preview.email}</strong>.
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogoutToSwitch}
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] px-6 py-3 text-sm font-medium text-[#FAF8F5] cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            {loggingOut ? "Signing out..." : "Log out & continue"}
          </button>
        </div>
      ) : isLoggedInSameEmail && currentUserHasWedding ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-[#B85C5A]/45 bg-[#FDF4F4] p-4 text-xs leading-relaxed text-[#9E3434]">
            Your account (<strong className="font-semibold">{currentUserEmail}</strong>) already belongs to another wedding workspace. In Make My Marriage V1, each account can belong to one wedding at a time.
          </div>
          <Link
            href="/dashboard"
            className="min-h-[44px] w-full inline-flex items-center justify-center rounded-full border border-[#D8CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] px-6 py-3 text-sm font-medium text-[#18181B]"
          >
            Return to Your Workspace
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {preview.requiresSignup ? (
            <>
              <p className="text-xs leading-relaxed text-[#57534E]">
                Create your personal account below to collaborate with the family on ceremonies, tasks, guests, expenses, and shared photos.
              </p>

              <div>
                <label htmlFor="accept-name" className="block text-[13px] font-medium text-[#18181B]">
                  Full name
                </label>
                <input
                  id="accept-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Rahul Sharma"
                  className="mt-2 min-h-[44px] w-full rounded-xl border border-[#D8CEC2] bg-[#FAF8F5]/65 px-4 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
                />
              </div>

              <PasswordField
                id="accept-password"
                label="Create password"
                autoComplete="new-password"
                placeholder="Choose a password"
                value={password}
                showPassword={showPassword}
                onChange={(val) => {
                  setPassword(val);
                  if (error) setError(null);
                }}
                onToggleVisibility={() => setShowPassword((prev) => !prev)}
                rightSlot={<span className="text-[11px] text-[#57534E]">Minimum 8 characters</span>}
              />
            </>
          ) : isLoggedInSameEmail ? (
            <p className="text-xs leading-relaxed text-[#57534E]">
              You are signed in as <strong className="text-[#18181B]">{currentUserEmail}</strong>. Confirm below to join <strong className="text-[#18181B]">{preview.weddingTitle}</strong>.
            </p>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-[#57534E]">
                An account already exists for <strong className="text-[#18181B]">{preview.email}</strong>. Enter your password to accept this invitation.
              </p>

              <PasswordField
                id="accept-existing-password"
                label="Account password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                showPassword={showPassword}
                onChange={(val) => {
                  setPassword(val);
                  if (error) setError(null);
                }}
                onToggleVisibility={() => setShowPassword((prev) => !prev)}
                rightSlot={
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-[#7C2D36] underline decoration-[#B8863B]/70 underline-offset-4"
                  >
                    Forgot password?
                  </Link>
                }
              />
            </>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#B85C5A]/45 bg-[#FDF4F4] px-4 py-3 text-[13px] leading-snug text-[#9E3434] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E3434]" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="min-h-[44px] w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] disabled:opacity-70 px-6 py-3 text-[15px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_6px_rgba(74,25,32,0.14)] transition-all cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Joining wedding...
              </>
            ) : preview.requiresSignup ? (
              "Create Account & Join Wedding"
            ) : (
              "Accept Invitation & Join"
            )}
          </button>
        </form>
      )}
    </div>
  );
}
