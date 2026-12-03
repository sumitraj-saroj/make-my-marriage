"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";

interface ResetPasswordFormProps {
  token: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!token) {
      setServerError("This password reset link is missing its token. Please request a new one.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword.length > 128) {
      setPasswordError("Password must be 128 characters or fewer.");
      return;
    }

    setPasswordError(null);
    setServerError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.ok) {
        setServerError(
          payload?.error?.message || "This reset link is invalid or has expired."
        );
        setSubmitting(false);
        return;
      }

      router.push("/login?reset=success");
    } catch {
      setServerError("Unable to reach the server right now. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-[440px] rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-7 md:p-9 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)]">
      <div>
        <h1 className="font-serif text-[30px] md:text-[36px] leading-[1.08] tracking-[-0.015em] font-medium text-[#18181B]">
          Choose a new password
        </h1>
        <p className="mt-2 text-sm leading-[1.6] text-[#44403C]">
          Enter a fresh password for your wedding account. All previous sessions will be signed out.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-7">
        <div>
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="reset-password" className="block text-[13px] font-medium text-[#18181B]">
              New password
            </label>
            <span className="text-[11px] text-[#57534E]">Minimum 8 characters</span>
          </div>
          <div className="relative mt-2">
            <input
              id="reset-password"
              name="newPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (passwordError) setPasswordError(null);
                if (serverError) setServerError(null);
              }}
              placeholder="Enter new password"
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "reset-password-error" : undefined}
              className={`min-h-[44px] w-full rounded-xl border bg-[#FAF8F5]/65 pl-4 pr-11 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] ${
                passwordError
                  ? "border-[#B85C5A] focus-visible:border-[#9E3434] focus-visible:ring-[#9E3434]/20"
                  : "border-[#D8CEC2] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#57534E] hover:text-[#18181B] hover:bg-[#F3EFE8] transition-colors cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" strokeWidth={1.6} />
              ) : (
                <Eye className="w-4 h-4" strokeWidth={1.6} />
              )}
            </button>
          </div>
          <div id="reset-password-error" aria-live="polite">
            {passwordError && (
              <p className="mt-1.5 text-[13px] font-medium text-[#9E3434]">{passwordError}</p>
            )}
          </div>
        </div>

        <div aria-live="polite">
          {serverError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#B85C5A]/45 bg-[#FDF4F4] px-4 py-3 text-[13px] leading-snug text-[#9E3434] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E3434]" strokeWidth={1.75} />
              <span>{serverError}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="mt-6 min-h-[44px] w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] active:bg-[#5E1F27] active:translate-y-[0.5px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-burgundy/25 disabled:opacity-70 disabled:cursor-not-allowed px-6 py-3 text-[15px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_6px_rgba(74,25,32,0.14)] transition-all cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#FAF8F5]/90" strokeWidth={1.75} />
              Updating password...
            </>
          ) : (
            "Update Password"
          )}
        </button>
      </form>

      <div className="mt-6 md:mt-7 pt-5 md:pt-6 border-t border-[#E7E2DA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
        <span>Need a new reset link?</span>
        <Link
          href="/forgot-password"
          className="font-semibold text-[#7C2D36] hover:text-[#63222A] underline decoration-[#B8863B]/70 underline-offset-4"
        >
          Request reset link
        </Link>
      </div>
    </div>
  );
}
