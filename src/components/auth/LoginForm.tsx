"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { isValidEmail } from "@/lib/workspace/helpers";
import { useWorkspace } from "@/lib/workspace/store";

interface LoginFormProps {
  resetSuccess?: boolean;
}

interface LoginApiResponse {
  ok: boolean;
  data?: {
    hasWedding: boolean;
  };
  error?: {
    message?: string;
  };
}

export function LoginForm({ resetSuccess = false }: LoginFormProps) {
  const router = useRouter();
  const { refreshAuth } = useWorkspace();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(): boolean {
    let valid = true;
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setEmailError("Please enter a valid email address.");
      valid = false;
    } else {
      setEmailError(null);
    }

    if (!password) {
      setPasswordError("Please enter your password.");
      valid = false;
    } else {
      setPasswordError(null);
    }

    return valid;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setAuthError(null);

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          rememberMe,
        }),
      });

      const payload = (await response.json().catch(() => null)) as LoginApiResponse | null;

      if (!response.ok || !payload?.ok) {
        setAuthError(
          payload?.error?.message || "Invalid email or password. Please try again."
        );
        setSubmitting(false);
        return;
      }

      await refreshAuth();
      router.push(payload.data?.hasWedding ? "/dashboard" : "/create-wedding");
      router.refresh();
    } catch {
      setAuthError("Unable to reach the server right now. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-[440px] rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-7 md:p-9 shadow-[0_24px_60px_-24px_rgba(24,24,27,0.08)]">
      <div>
        <h1 className="font-serif text-[30px] md:text-[38px] leading-[1.08] tracking-[-0.015em] font-medium text-[#18181B]">
          Welcome back
        </h1>
        <p className="mt-2 text-sm leading-[1.6] text-[#44403C]">
          Sign in to open your shared family wedding workspace.
        </p>
      </div>

      {resetSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-xl border border-[#B8863B]/40 bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#18181B] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#7C2D36]" strokeWidth={1.75} />
          <span>Your password has been updated. Log in with your new password.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-7">
        <div>
          <label htmlFor="login-email" className="block text-[13px] font-medium text-[#18181B]">
            Email address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(null);
              if (authError) setAuthError(null);
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "login-email-error" : undefined}
            className={`mt-2 min-h-[44px] w-full rounded-xl border bg-[#FAF8F5]/65 px-4 py-3 text-sm text-[#18181B] placeholder:text-[#6B655E] transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-[3px] ${
              emailError
                ? "border-[#B85C5A] focus-visible:border-[#9E3434] focus-visible:ring-[#9E3434]/20"
                : "border-[#D8CEC2] focus-visible:border-burgundy focus-visible:ring-burgundy/20"
            }`}
          />
          <div id="login-email-error" aria-live="polite">
            {emailError && (
              <p className="mt-1.5 text-[13px] font-medium text-[#9E3434]">{emailError}</p>
            )}
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="login-password" className="block text-[13px] font-medium text-[#18181B]">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#7C2D36] hover:text-[#63222A] underline decoration-[#B8863B]/70 underline-offset-4"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-2">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
                if (authError) setAuthError(null);
              }}
              placeholder="Enter your password"
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "login-password-error" : undefined}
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
          <div id="login-password-error" aria-live="polite">
            {passwordError && (
              <p className="mt-1.5 text-[13px] font-medium text-[#9E3434]">{passwordError}</p>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center">
          <label
            htmlFor="login-remember"
            className="inline-flex items-center gap-2.5 cursor-pointer select-none group"
          >
            <span className="relative inline-flex items-center justify-center">
              <input
                id="login-remember"
                name="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`h-4 w-4 rounded-[5px] border flex items-center justify-center transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-burgundy/20 ${
                  rememberMe
                    ? "border-burgundy bg-burgundy text-[#FAF8F5]"
                    : "border-[#D8CEC2] bg-[#FAF8F5]/65 group-hover:border-[#B8ADA0]"
                }`}
              >
                {rememberMe && <Check className="w-3 h-3" strokeWidth={2.5} />}
              </span>
            </span>
            <span className="text-[13px] font-medium text-[#44403C]">Remember me</span>
          </label>
        </div>

        <div aria-live="polite">
          {authError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#B85C5A]/45 bg-[#FDF4F4] px-4 py-3 text-[13px] leading-snug text-[#9E3434] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E3434]" strokeWidth={1.75} />
              <span>{authError}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="mt-5 min-h-[44px] w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-full border border-[#65222A] bg-burgundy hover:bg-[#6B252D] active:bg-[#5E1F27] active:translate-y-[0.5px] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-burgundy/25 disabled:opacity-70 disabled:cursor-not-allowed px-6 py-3 text-[15px] font-medium text-[#FAF8F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_6px_rgba(74,25,32,0.14)] transition-all cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#FAF8F5]/90" strokeWidth={1.75} />
              Logging in...
            </>
          ) : (
            "Log In"
          )}
        </button>
      </form>

      <div className="mt-6 md:mt-7 pt-5 md:pt-6 border-t border-[#E7E2DA] space-y-2.5 text-xs text-[#57534E]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>New to Make My Marriage?</span>
          <Link
            href="/signup"
            className="font-semibold text-[#7C2D36] hover:text-[#63222A] underline decoration-[#B8863B]/70 underline-offset-4"
          >
            Create an account
          </Link>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>Just exploring?</span>
          <Link
            href="/dashboard"
            className="font-medium text-[#57534E] hover:text-[#18181B] underline decoration-[#D8CEC2] underline-offset-4"
          >
            Open Sumit &amp; Princi demo
          </Link>
        </div>
      </div>
    </div>
  );
}
