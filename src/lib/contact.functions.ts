import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { COMPANY } from "./company";

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email address").max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  service: z.string().trim().max(120).optional().or(z.literal("")),
  budget: z.string().trim().max(60).optional().or(z.literal("")),
  message: z.string().trim().min(20, "Please give us at least a couple of sentences").max(2000),
});

export type ContactInput = z.infer<typeof contactSchema>;

export interface SubmitEnquiryResult {
  ok: true;
  dbSaved: boolean;
  autoEmailSent: boolean;
  provider?: string;
}

function getEnvVar(name: string): string | undefined {
  if (typeof process !== "undefined" && process.env[name]) {
    return process.env[name];
  }
  const cfEnv = (globalThis as unknown as { __env__?: Record<string, string> }).__env__;
  return cfEnv?.[name];
}

function buildPlainText(data: ContactInput): string {
  return [
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Company: ${data.company || "-"}`,
    `Phone: ${data.phone || "-"}`,
    `Service: ${data.service || "-"}`,
    `Budget: ${data.budget || "-"}`,
    "",
    "Message:",
    data.message,
  ].join("\n");
}

async function saveEnquiryToSupabase(data: ContactInput): Promise<boolean> {
  const url = getEnvVar("SUPABASE_URL") || getEnvVar("VITE_SUPABASE_URL");
  if (!url) return false;

  const payload = {
    name: data.name,
    company: data.company || null,
    email: data.email,
    phone: data.phone || null,
    service: data.service || null,
    budget: data.budget || null,
    message: data.message,
  };

  const keys = [
    getEnvVar("SUPABASE_SERVICE_ROLE_KEY"),
    getEnvVar("SUPABASE_PUBLISHABLE_KEY"),
    getEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY"),
  ].filter((k): k is string => Boolean(k));

  for (const apiKey of keys) {
    try {
      const headers: Record<string, string> = {
        apikey: apiKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      };
      // Legacy JWT keys use Bearer auth; opaque sb_secret_ / sb_publishable_ keys use apikey only.
      if (!apiKey.startsWith("sb_")) {
        headers.Authorization = `Bearer ${apiKey}`;
      }

      const res = await fetch(`${url}/rest/v1/contact_submissions`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      if (res.ok) return true;
      const errText = await res.text().catch(() => "");
      console.warn(`[contact] Supabase insert failed (${res.status}):`, errText);
    } catch (err) {
      console.warn("[contact] Supabase insert error:", err);
    }
  }

  return false;
}

async function tryServerAutoEmail(
  data: ContactInput,
): Promise<{ sent: boolean; provider?: string }> {
  const recipient = COMPANY.email;
  const subject = `New Enquiry from ${data.name}${data.service ? ` (${data.service})` : ""}`;
  const text = buildPlainText(data);

  // 1. Cloudflare Email Sending binding (if configured)
  const cfEnv = (
    globalThis as unknown as {
      __env__?: {
        EMAIL?: { send?: (msg: unknown) => Promise<void> };
      };
    }
  ).__env__;
  if (cfEnv?.EMAIL?.send) {
    try {
      await cfEnv.EMAIL.send({
        to: [{ email: recipient }],
        from: {
          email: getEnvVar("RESEND_FROM_EMAIL") || `noreply@${new URL(getEnvVar("SITE_URL") || "https://nexoradigitalsolutions.pages.dev").hostname}`,
          name: "Nexora Digital Solutions",
        },
        replyTo: { email: data.email, name: data.name },
        subject,
        text,
      });
      return { sent: true, provider: "cloudflare-email" };
    } catch (err) {
      console.error("[contact] Cloudflare EMAIL binding failed:", err);
    }
  }

  // 2. Resend API
  const resendKey = getEnvVar("RESEND_API_KEY");
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: getEnvVar("RESEND_FROM_EMAIL") || "NexoraVerify <onboarding@resend.dev>",
          to: [recipient],
          reply_to: data.email,
          subject,
          text,
        }),
      });
      if (res.ok) return { sent: true, provider: "resend" };
      console.error("[contact] Resend failed:", res.status, await res.text().catch(() => ""));
    } catch (err) {
      console.error("[contact] Resend error:", err);
    }
  }

  // 3. Brevo (Sendinblue) API
  const brevoKey = getEnvVar("BREVO_API_KEY");
  if (brevoKey) {
    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: "Nexora Website", email: recipient },
          to: [{ email: recipient, name: "Nexora Digital Solutions" }],
          replyTo: { email: data.email, name: data.name },
          subject,
          textContent: text,
        }),
      });
      if (res.ok) return { sent: true, provider: "brevo" };
      console.error("[contact] Brevo failed:", res.status, await res.text().catch(() => ""));
    } catch (err) {
      console.error("[contact] Brevo error:", err);
    }
  }

  // 4. Web3Forms API
  const web3FormsKey = getEnvVar("WEB3FORMS_ACCESS_KEY");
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
          subject,
          from_name: data.name,
          replyto: data.email,
          ...data,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { success?: boolean };
      if (res.ok && json.success === true) return { sent: true, provider: "web3forms" };
      console.error("[contact] Web3Forms failed:", res.status, json);
    } catch (err) {
      console.error("[contact] Web3Forms error:", err);
    }
  }

  // 5. Custom webhook / Formspree endpoint
  const webhookUrl = getEnvVar("FORMSPREE_ENDPOINT") || getEnvVar("ENQUIRY_WEBHOOK_URL");
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ ...data, _subject: subject, to: recipient }),
      });
      if (res.ok) return { sent: true, provider: "webhook" };
      console.error("[contact] Webhook failed:", res.status);
    } catch (err) {
      console.error("[contact] Webhook error:", err);
    }
  }

  return { sent: false };
}

export const submitEnquiry = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => contactSchema.parse(data))
  .handler(async ({ data }): Promise<SubmitEnquiryResult> => {
    const [dbSaved, mailResult] = await Promise.all([
      saveEnquiryToSupabase(data),
      tryServerAutoEmail(data),
    ]);

    if (!dbSaved && !mailResult.sent) {
      throw new Error("We could not record your enquiry right now. Please try again.");
    }

    return {
      ok: true,
      dbSaved,
      autoEmailSent: mailResult.sent,
      ...(mailResult.provider ? { provider: mailResult.provider } : {}),
    };
  });
