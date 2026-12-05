import { Resend } from "resend";
import { ApiError, getAppBaseUrl } from "@/lib/api/response";
import { formatEventDateLabel, formatEventTimeLabel } from "@/lib/workspace/helpers";
import type { MemberRole } from "@/types/wedding";

export interface EmailEventSummary {
  name: string;
  startsAt: string;
  venueName: string;
  address: string;
  dressCode: string;
}

export interface GuestEmailContext {
  toEmail: string;
  guestName: string;
  maxGuests: number;
  inviteToken: string;
  weddingTitle: string;
  weddingDate: string;
  weddingTimeZone: string;
  weddingLocation: string;
  invitedEvents: EmailEventSummary[];
}

export interface MemberInviteEmailContext {
  toEmail: string;
  inviterName: string;
  weddingTitle: string;
  weddingDate: string;
  weddingLocation: string;
  role: MemberRole;
  inviteToken: string;
}

export interface PasswordResetEmailContext {
  toEmail: string;
  userName: string;
  resetToken: string;
}

export class EmailProviderError extends Error {
  readonly code: "EMAIL_NOT_CONFIGURED" | "RESEND_ERROR";
  readonly statusCode?: number;

  constructor(
    code: "EMAIL_NOT_CONFIGURED" | "RESEND_ERROR",
    message: string,
    statusCode?: number
  ) {
    super(message);
    this.name = "EmailProviderError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function getEmailConfigStatus(): {
  configured: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (!process.env.RESEND_API_KEY?.trim()) missing.push("RESEND_API_KEY");
  if (!process.env.EMAIL_FROM?.trim()) missing.push("EMAIL_FROM");
  return {
    configured: missing.length === 0,
    missing,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatReadableWeddingDate(weddingDate: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${weddingDate}T00:00:00Z`));
  } catch {
    return weddingDate;
  }
}

function wrapEditorialEmailShell(params: {
  eyebrow: string;
  heading: string;
  subtitle: string;
  bodyHtml: string;
  ctaUrl: string;
  ctaLabel: string;
  fallbackNote: string;
  footerNote: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
  <body style="margin: 0; padding: 24px 12px; background-color: #FAF8F5; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #18181B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E7E2DA; border-radius: 16px; overflow: hidden;">
      <tr>
        <td style="padding: 32px 28px 24px; text-align: center; border-bottom: 1px solid #E7E2DA; background-color: #FFFFFF;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #7C2D36;">
            ${escapeHtml(params.eyebrow)}
          </div>
          <h1 style="margin: 10px 0 8px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 36px; font-weight: 500; line-height: 1.15; color: #18181B;">
            ${escapeHtml(params.heading)}
          </h1>
          <div style="font-size: 13px; color: #57534E;">
            ${escapeHtml(params.subtitle)}
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding: 24px 28px;">
          ${params.bodyHtml}

          <div style="margin-top: 24px; text-align: center;">
            <a href="${escapeHtml(params.ctaUrl)}" style="display: inline-block; padding: 13px 28px; border-radius: 9999px; background-color: #7C2D36; color: #FAF8F5; font-size: 14px; font-weight: 600; text-decoration: none;">
              ${escapeHtml(params.ctaLabel)}
            </a>
          </div>

          <p style="margin: 18px 0 0; font-size: 12px; line-height: 1.5; color: #78716C; text-align: center;">
            ${escapeHtml(params.fallbackNote)}<br />
            <a href="${escapeHtml(params.ctaUrl)}" style="color: #7C2D36; word-break: break-all;">${escapeHtml(params.ctaUrl)}</a>
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding: 16px 28px; border-top: 1px solid #E7E2DA; background-color: #FAF8F5; font-size: 11px; color: #78716C; text-align: center;">
          ${escapeHtml(params.footerNote)}
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildGuestInvitationEmail(
  ctx: GuestEmailContext,
  kind: "GUEST_INVITE" | "RSVP_REMINDER"
) {
  const inviteUrl = `${getAppBaseUrl()}/invite/${encodeURIComponent(ctx.inviteToken)}`;
  const dateLabel = formatReadableWeddingDate(ctx.weddingDate);
  const partyLabel = `${ctx.maxGuests} guest${ctx.maxGuests > 1 ? "s" : ""}`;

  const isReminder = kind === "RSVP_REMINDER";
  const subject = isReminder
    ? `RSVP Reminder: ${ctx.weddingTitle} (${dateLabel})`
    : `You are invited: ${ctx.weddingTitle} (${dateLabel})`;

  const eyebrow = isReminder ? "Kind Wedding RSVP Reminder" : "Personal Wedding Invitation";
  const ctaLabel = isReminder ? "Confirm Your RSVP" : "View Invite & RSVP";

  const introHtml = isReminder
    ? `Namaste <strong style="color: #18181B;">${escapeHtml(ctx.guestName)}</strong>, we would love to confirm your attendance for <strong style="color: #18181B;">${escapeHtml(ctx.weddingTitle)}</strong> (reserved for up to ${escapeHtml(partyLabel)}). Please share your RSVP when convenient using your private link below.`
    : `Namaste <strong style="color: #18181B;">${escapeHtml(ctx.guestName)}</strong>, our families joyfully invite you (up to <strong style="color: #18181B;">${escapeHtml(partyLabel)}</strong>) to celebrate <strong style="color: #18181B;">${escapeHtml(ctx.weddingTitle)}</strong> with us.`;

  const eventsHtml =
    ctx.invitedEvents.length > 0
      ? ctx.invitedEvents
          .map((ev) => {
            const whenLabel = `${formatEventDateLabel(ev.startsAt, ctx.weddingTimeZone)} · ${formatEventTimeLabel(ev.startsAt, ctx.weddingTimeZone)}`;
            const venueLine = ev.address ? `${ev.venueName} · ${ev.address}` : ev.venueName;
            return `
              <tr>
                <td style="padding: 12px 14px; border: 1px solid #E7E2DA; border-radius: 10px; background-color: #FAF8F5;">
                  <div style="font-size: 16px; font-weight: 600; color: #18181B;">${escapeHtml(ev.name)}</div>
                  <div style="margin-top: 4px; font-size: 13px; font-weight: 600; color: #7C2D36;">${escapeHtml(whenLabel)}</div>
                  ${
                    venueLine
                      ? `<div style="margin-top: 4px; font-size: 13px; color: #57534E;">${escapeHtml(venueLine)}</div>`
                      : ""
                  }
                  ${
                    ev.dressCode
                      ? `<div style="margin-top: 4px; font-size: 12px; color: #57534E;">Dress code: ${escapeHtml(ev.dressCode)}</div>`
                      : ""
                  }
                </td>
              </tr>
              <tr><td style="height: 8px;"></td></tr>
            `;
          })
          .join("")
      : `
        <tr>
          <td style="padding: 12px 14px; border: 1px solid #E7E2DA; border-radius: 10px; background-color: #FAF8F5; font-size: 13px; color: #57534E;">
            Ceremony details will be updated on your personal invitation page.
          </td>
        </tr>
      `;

  const bodyHtml = `
    <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.65; color: #57534E;">
      ${introHtml}
    </p>
    <div style="margin-bottom: 10px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #18181B;">
      Your Invited Celebrations
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      ${eventsHtml}
    </table>
  `;

  const html = wrapEditorialEmailShell({
    eyebrow,
    heading: ctx.weddingTitle,
    subtitle: `${dateLabel} · ${ctx.weddingLocation}`,
    bodyHtml,
    ctaUrl: inviteUrl,
    ctaLabel,
    fallbackNote:
      "No account or password needed. If the button does not work, open this private link:",
    footerNote: `Sent for ${ctx.weddingTitle} via Make My Marriage`,
  });

  const eventsText = ctx.invitedEvents
    .map((ev) => {
      const whenLabel = `${formatEventDateLabel(ev.startsAt, ctx.weddingTimeZone)} at ${formatEventTimeLabel(ev.startsAt, ctx.weddingTimeZone)}`;
      return `- ${ev.name}: ${whenLabel}${ev.venueName ? ` (${ev.venueName})` : ""}`;
    })
    .join("\n");

  const text = [
    `Namaste ${ctx.guestName},`,
    "",
    isReminder
      ? `This is a friendly RSVP reminder for ${ctx.weddingTitle} on ${dateLabel} in ${ctx.weddingLocation}.`
      : `Our families joyfully invite you (up to ${partyLabel}) to celebrate ${ctx.weddingTitle} on ${dateLabel} in ${ctx.weddingLocation}.`,
    "",
    ctx.invitedEvents.length > 0 ? "Your Invited Celebrations:\n" + eventsText : "",
    "",
    `View invite and submit RSVP (no login needed): ${inviteUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function buildMemberInviteEmail(ctx: MemberInviteEmailContext) {
  const acceptUrl = `${getAppBaseUrl()}/accept-invite?token=${encodeURIComponent(ctx.inviteToken)}`;
  const dateLabel = formatReadableWeddingDate(ctx.weddingDate);
  const roleLabel = ctx.role === "ADMIN" ? "Wedding Admin" : "Wedding Manager";
  const roleDesc =
    ctx.role === "ADMIN"
      ? "As a Wedding Admin, you can plan all ceremonies, tasks, guests, expenses, and vendors, and manage family member access."
      : "As a Wedding Manager, you can collaborate on ceremonies, tasks, guests, expenses, vendors, website, and shared photos.";

  const subject = `${ctx.inviterName} invited you to help plan ${ctx.weddingTitle}`;

  const bodyHtml = `
    <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.65; color: #57534E;">
      <strong style="color: #18181B;">${escapeHtml(ctx.inviterName)}</strong> has invited you to join the family planning workspace for <strong style="color: #18181B;">${escapeHtml(ctx.weddingTitle)}</strong> as a <strong style="color: #7C2D36;">${escapeHtml(roleLabel)}</strong>.
    </p>
    <div style="padding: 14px 16px; border: 1px solid #E7E2DA; border-radius: 12px; background-color: #FAF8F5; font-size: 13px; line-height: 1.6; color: #57534E;">
      ${escapeHtml(roleDesc)}
    </div>
    <p style="margin: 14px 0 0; font-size: 12px; color: #78716C;">
      This invitation link is valid for 7 days and is tied to ${escapeHtml(ctx.toEmail)}.
    </p>
  `;

  const html = wrapEditorialEmailShell({
    eyebrow: "Family Workspace Invitation",
    heading: ctx.weddingTitle,
    subtitle: `${dateLabel} · ${ctx.weddingLocation}`,
    bodyHtml,
    ctaUrl: acceptUrl,
    ctaLabel: "Accept Invitation & Join",
    fallbackNote: "If the button does not work, open this invitation link in your browser:",
    footerNote: "Sent via Make My Marriage",
  });

  const text = [
    "Namaste,",
    "",
    `${ctx.inviterName} has invited you to help plan ${ctx.weddingTitle} (${dateLabel} in ${ctx.weddingLocation}) as a ${roleLabel}.`,
    roleDesc,
    "",
    `Accept your invitation (valid for 7 days): ${acceptUrl}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildPasswordResetEmail(ctx: PasswordResetEmailContext) {
  const resetUrl = `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(ctx.resetToken)}`;
  const subject = "Reset your Make My Marriage password";

  const bodyHtml = `
    <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.65; color: #57534E;">
      Hi <strong style="color: #18181B;">${escapeHtml(ctx.userName)}</strong>, we received a request to reset the password for your Make My Marriage account.
    </p>
    <div style="padding: 14px 16px; border: 1px solid #E7E2DA; border-radius: 12px; background-color: #FAF8F5; font-size: 13px; line-height: 1.6; color: #57534E;">
      This password reset link is valid for <strong>1 hour</strong> and can be used once. If you did not request a password reset, you can safely ignore this email.
    </div>
  `;

  const html = wrapEditorialEmailShell({
    eyebrow: "Account Security",
    heading: "Reset your password",
    subtitle: "Make My Marriage",
    bodyHtml,
    ctaUrl: resetUrl,
    ctaLabel: "Choose a New Password",
    fallbackNote: "If the button does not work, copy and paste this reset link:",
    footerNote: "Make My Marriage Account Security",
  });

  const text = [
    `Hi ${ctx.userName},`,
    "",
    "We received a request to reset your Make My Marriage password.",
    `Reset your password (valid for 1 hour): ${resetUrl}`,
    "",
    "If you did not request this, you can safely ignore this email.",
  ].join("\n");

  return { subject, html, text };
}

/**
 * Send one email via Resend. Throws EmailProviderError so callers can decide
 * whether to return an HTTP 502/503 or schedule a queued job retry.
 */
export async function sendEmailViaResend(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}): Promise<{ providerMessageId: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    throw new EmailProviderError(
      "EMAIL_NOT_CONFIGURED",
      "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM in your environment."
    );
  }

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send(
    {
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    },
    params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined
  );

  if (error || !data?.id) {
    const providerMessage =
      error && typeof error === "object" && "message" in error && typeof error.message === "string"
        ? error.message
        : "Resend rejected or failed to deliver the email.";
    const statusCode =
      error && typeof error === "object" && "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : undefined;
    throw new EmailProviderError("RESEND_ERROR", providerMessage, statusCode);
  }

  return { providerMessageId: data.id };
}

/**
 * Send one synchronous email from an authenticated Route Handler, mapping
 * provider errors into safe public ApiError envelopes.
 */
export async function sendSynchronousEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}): Promise<{ providerMessageId: string }> {
  try {
    return await sendEmailViaResend(params);
  } catch (err) {
    if (err instanceof EmailProviderError && err.code === "EMAIL_NOT_CONFIGURED") {
      throw new ApiError(503, "EXTERNAL_SERVICE_ERROR", err.message, {
        subCode: "EMAIL_NOT_CONFIGURED",
      });
    }
    if (
      err instanceof EmailProviderError &&
      err.statusCode !== undefined &&
      err.statusCode >= 400 &&
      err.statusCode < 500
    ) {
      throw new ApiError(
        502,
        "EXTERNAL_SERVICE_ERROR",
        "Email provider could not deliver to this recipient address. Please verify the address or sender domain configuration.",
        { subCode: "PROVIDER_REJECTED" }
      );
    }
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to deliver email through Resend right now. Please try again."
    );
  }
}
