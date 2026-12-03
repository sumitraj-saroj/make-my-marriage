"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { isValidEmail } from "@/lib/workspace/helpers";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmed = email.trim();
    if (!trimmed || !isValidEmail(trimmed)) {
      setEmailError("Please enter a valid email address.");
      return;
    }

    setEmailError(null);
    setServerError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.ok) {
        setServerError(
          payload?.error?.message || "Could not send a reset link right now. Please try again."
        );
        setSubmitting(false);
        return;
      }

      setSent(true);
      setSubmitting(false);
    } catch {
      setServerError("Unable to reach the server right now. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-[440px] rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-7 md:p-9 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)]">
      <div>
        <h1 className="font-serif text-[30px] md:text-[36px] leading-[1.08] tracking-[-0.015em] font-medium text-[#18181B]">
          Reset your password
        </h1>
        <p className="mt-2 text-sm leading-[1.6] text-[#44403C]">
          Enter the email address for your wedding account and we will send a password reset link.
        </p>
      </div>

      {sent ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-xl border border-[#B8863B]/40 bg-[#FAF8F5] px-4 py-4 text-sm leading-relaxed text-[#18181B] flex items-start gap-3"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-1 text-[#7C2D36]" strokeWidth={1.75} />
          <div>
            <p className="font-medium">Check your email</p>
            <p className="mt-1 text-xs text-[#57534E]">
              If an account exists for <span className="font-medium text-[#18181B]">{email.trim()}</span>, a reset link valid for 1 hour has been generated.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-7">
          <div>
            <label htmlFor="forgot-email" className="block text-[13px] font-medium text-[#18181B]">
              Email address
            </label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
                if (serverError) setServerError(null);
              }}
              placeholder="you@example.com"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "forgot-email-error" : undefined}
              className={`mt-2 min-h-[44px] w-full rounded-xl border bg-[#FAF8F5]/65 px-4 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] ${
                emailError
                  ? "border-[#B85C5A] focus-visible:border-[#9E3434] focus-visible:ring-[#9E3434]/20"
                  : "border-[#D8CEC2] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
              }`}
            />
            <div id="forgot-email-error" aria-live="polite">
              {emailError && (
                <p className="mt-1.5 text-[13px] font-medium text-[#9E3434]">{emailError}</p>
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
                Sending link...
              </>
            ) : (
              "Send Reset Link"
            )}
          </button>
        </form>
      )}

      <div className="mt-6 md:mt-7 pt-5 md:pt-6 border-t border-[#E7E2DA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
        <span>Remembered your password?</span>
        <Link
          href="/login"
          className="font-semibold text-[#7C2D36] hover:text-[#63222A] underline decoration-[#B8863B]/70 underline-offset-4"
        >
          Back to Log In
        </Link>
      </div>
    </div>
  );
}
