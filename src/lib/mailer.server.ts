import { COMPANY } from "./company";

export function getServerEnvVar(name: string): string | undefined {
  if (typeof process !== "undefined" && process.env[name]) {
    return process.env[name];
  }
  const cfEnv = (globalThis as unknown as { __env__?: Record<string, string> }).__env__;
  return cfEnv?.[name];
}

export interface EmailMessageOptions {
  to: string;
  toName?: string;
  subject: string;
  text: string;
  replyTo?: string;
  replyToName?: string;
  /** Extra payload keys forwarded only to form-relay services when sending to COMPANY.email. */
  relayFields?: Record<string, unknown>;
}

export interface EmailDispatchResult {
  sent: boolean;
  provider?: string;
}

/**
 * Dispatches transactional mail through whichever server mail provider is
 * configured in runtime secrets (Cloudflare Email, Resend, Brevo, or relay for
 * internal inbox notifications).
 */
export async function sendServerEmail(
  msg: EmailMessageOptions,
): Promise<EmailDispatchResult> {
  const cfEnv = (
    globalThis as unknown as {
      __env__?: {
        EMAIL?: { send?: (payload: unknown) => Promise<void> };
      };
    }
  ).__env__;

  if (cfEnv?.EMAIL?.send) {
    try {
      const siteHost = new URL(
        getServerEnvVar("SITE_URL") || "https://nexoradigitalsolutions.me",
      ).hostname;
      await cfEnv.EMAIL.send({
        to: [{ email: msg.to, ...(msg.toName ? { name: msg.toName } : {}) }],
        from: {
          email: getServerEnvVar("RESEND_FROM_EMAIL") || `noreply@${siteHost}`,
          name: COMPANY.shortName,
        },
        ...(msg.replyTo
          ? { replyTo: { email: msg.replyTo, ...(msg.replyToName ? { name: msg.replyToName } : {}) } }
          : {}),
        subject: msg.subject,
        text: msg.text,
      });
      return { sent: true, provider: "cloudflare-email" };
    } catch (err) {
      console.error("[mailer] Cloudflare EMAIL binding failed:", err);
    }
  }

  const resendKey = getServerEnvVar("RESEND_API_KEY");
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: getServerEnvVar("RESEND_FROM_EMAIL") || "Nexora Digital Solutions <onboarding@resend.dev>",
          to: [msg.to],
          ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
          subject: msg.subject,
          text: msg.text,
        }),
      });
      if (res.ok) return { sent: true, provider: "resend" };
      console.error("[mailer] Resend failed:", res.status, await res.text().catch(() => ""));
    } catch (err) {
      console.error("[mailer] Resend error:", err);
    }
  }

  const brevoKey = getServerEnvVar("BREVO_API_KEY");
  if (brevoKey) {
    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: COMPANY.shortName, email: COMPANY.email },
          to: [{ email: msg.to, ...(msg.toName ? { name: msg.toName } : {}) }],
          ...(msg.replyTo
            ? { replyTo: { email: msg.replyTo, ...(msg.replyToName ? { name: msg.replyToName } : {}) } }
            : {}),
          subject: msg.subject,
          textContent: msg.text,
        }),
      });
      if (res.ok) return { sent: true, provider: "brevo" };
      console.error("[mailer] Brevo failed:", res.status, await res.text().catch(() => ""));
    } catch (err) {
      console.error("[mailer] Brevo error:", err);
    }
  }

  // Form-relay providers can only route inbound notifications to the company inbox.
  if (msg.to.toLowerCase() === COMPANY.email.toLowerCase()) {
    const web3FormsKey = getServerEnvVar("WEB3FORMS_ACCESS_KEY");
    if (web3FormsKey) {
      try {
        const res = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            access_key: web3FormsKey,
            subject: msg.subject,
            from_name: msg.replyToName || msg.toName || COMPANY.shortName,
            replyto: msg.replyTo || msg.to,
            ...(msg.relayFields ?? { message: msg.text }),
          }),
        });
        const json = (await res.json().catch(() => ({}))) as { success?: boolean };
        if (res.ok && json.success === true) return { sent: true, provider: "web3forms" };
        console.error("[mailer] Web3Forms failed:", res.status, json);
      } catch (err) {
        console.error("[mailer] Web3Forms error:", err);
      }
    }

    const webhookUrl = getServerEnvVar("FORMSPREE_ENDPOINT") || getServerEnvVar("ENQUIRY_WEBHOOK_URL");
    if (webhookUrl) {
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            ...(msg.relayFields ?? {}),
            _subject: msg.subject,
            to: msg.to,
            text: msg.text,
          }),
        });
        if (res.ok) return { sent: true, provider: "webhook" };
        console.error("[mailer] Webhook failed:", res.status);
      } catch (err) {
        console.error("[mailer] Webhook error:", err);
      }
    }
  }

  return { sent: false };
}
