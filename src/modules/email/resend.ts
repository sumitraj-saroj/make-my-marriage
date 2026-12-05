import { Resend } from "resend";
import { ApiError, getAppBaseUrl } from "@/lib/api/response";
import { formatEventDateLabel, formatEventTimeLabel } from "@/lib/workspace/helpers";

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

export class EmailProviderError extends Error {
  readonly code: "EMAIL_NOT_CONFIGURED" | "RESEND_ERROR";

  constructor(code: "EMAIL_NOT_CONFIGURED" | "RESEND_ERROR", message: string) {
    super(message);
    this.name = "EmailProviderError";
    this.code = code;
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

function buildEmailHtml(params: {
  eyebrow: string;
  heading: string;
  introHtml: string;
  weddingTitle: string;
  weddingDateLabel: string;
  weddingLocation: string;
  weddingTimeZone: string;
  invitedEvents: EmailEventSummary[];
  inviteUrl: string;
  ctaLabel: string;
}): string {
  const eventsHtml =
    params.invitedEvents.length > 0
      ? params.invitedEvents
          .map((ev) => {
            const whenLabel = `${formatEventDateLabel(ev.startsAt, params.weddingTimeZone)} · ${formatEventTimeLabel(ev.startsAt, params.weddingTimeZone)}`;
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
            ${escapeHtml(params.weddingDateLabel)} · ${escapeHtml(params.weddingLocation)}
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding: 24px 28px;">
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.65; color: #57534E;">
            ${params.introHtml}
          </p>

          <div style="margin-bottom: 10px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #18181B;">
            Your Invited Celebrations
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            ${eventsHtml}
          </table>

          <div style="margin-top: 24px; text-align: center;">
            <a href="${escapeHtml(params.inviteUrl)}" style="display: inline-block; padding: 13px 28px; border-radius: 9999px; background-color: #7C2D36; color: #FAF8F5; font-size: 14px; font-weight: 600; text-decoration: none;">
              ${escapeHtml(params.ctaLabel)}
            </a>
          </div>

          <p style="margin: 18px 0 0; font-size: 12px; line-height: 1.5; color: #78716C; text-align: center;">
            No account or password needed. If the button does not work, open this private link:<br />
            <a href="${escapeHtml(params.inviteUrl)}" style="color: #7C2D36; word-break: break-all;">${escapeHtml(params.inviteUrl)}</a>
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding: 16px 28px; border-top: 1px solid #E7E2DA; background-color: #FAF8F5; font-size: 11px; color: #78716C; text-align: center;">
          Sent for ${escapeHtml(params.weddingTitle)} via Make My Marriage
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

  const html = buildEmailHtml({
    eyebrow,
    heading: ctx.weddingTitle,
    introHtml,
    weddingTitle: ctx.weddingTitle,
    weddingDateLabel: dateLabel,
    weddingLocation: ctx.weddingLocation,
    weddingTimeZone: ctx.weddingTimeZone,
    invitedEvents: ctx.invitedEvents,
    inviteUrl,
    ctaLabel,
  });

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
    throw new EmailProviderError("RESEND_ERROR", providerMessage);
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
    throw new ApiError(
      502,
      "EXTERNAL_SERVICE_ERROR",
      "Unable to deliver email through Resend right now. Please try again."
    );
  }
}
