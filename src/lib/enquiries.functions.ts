import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateDoubleVerifiedEmail } from "./email-validation";
import { isValidUtr, sanitizeUtrInput } from "./enquiry-status";

export interface EnquiryCertificateSummary {
  id: string;
  certificate_number: string;
  title: string;
  cert_type: string;
  program: string | null;
  issued_at: string;
  expires_at: string | null;
  status: string;
  verification_token: string;
}

export interface EnquiryMessageRecord {
  id: string;
  enquiry_id: string;
  sender_id: string | null;
  sender_role: "user" | "admin";
  sender_name: string;
  body: string;
  created_at: string;
}

export interface ClientEnquiryRecord {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  company: string | null;
  email: string;
  phone: string | null;
  service: string | null;
  budget: string | null;
  message: string;
  enquiry_type?: string | null;
  course_name?: string | null;
  branch_name?: string | null;
  user_id: string | null;
  status: string;
  fee_amount: number | null;
  upi_id: string | null;
  custom_qr_url: string | null;
  payment_note: string | null;
  payment_status: string;
  utr_number: string | null;
  utr_submitted_at: string | null;
  payment_verified_at: string | null;
  payment_failure_reason: string | null;
  certificate_email: string | null;
  certificate_email_verified: boolean;
  certificate_id: string | null;
  certificate_sent_at: string | null;
  certificate: EnquiryCertificateSummary | null;
  messages: EnquiryMessageRecord[];
}

function getClaimEmail(claims: Record<string, unknown>): string | null {
  const email = claims["email"];
  return typeof email === "string" && email.includes("@") ? email.toLowerCase() : null;
}

function getClaimFullName(claims: Record<string, unknown>): string | null {
  const meta = claims["user_metadata"] as Record<string, unknown> | undefined;
  const name = meta?.["full_name"];
  return typeof name === "string" && name.trim().length > 0 ? name.trim() : null;
}

export const getMyEnquiries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userEmail = getClaimEmail(context.claims as Record<string, unknown>);

    if (userEmail) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin
          .from("contact_submissions")
          .update({ user_id: context.userId })
          .is("user_id", null)
          .ilike("email", userEmail);
      } catch {
        // Optional when admin key is absent locally
      }
    }

    const { data, error } = await context.supabase
      .from("contact_submissions")
      .select(
        "*, certificates(id, certificate_number, title, cert_type, program, issued_at, expires_at, status, verification_token), enquiry_messages(id, enquiry_id, sender_id, sender_role, sender_name, body, created_at)",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });

    if (error) {
      const msg = error.message || "";
      if (
        msg.includes("does not exist") ||
        msg.includes("Could not find") ||
        msg.includes("schema cache")
      ) {
        return {
          schemaReady: false as const,
          schemaError: msg,
          enquiries: [] as ClientEnquiryRecord[],
        };
      }
      throw new Error(error.message);
    }

    const enquiries: ClientEnquiryRecord[] = (data ?? []).map((row) => {
      const rawCert = (
        row as unknown as {
          certificates?: EnquiryCertificateSummary | EnquiryCertificateSummary[] | null;
        }
      ).certificates;
      const cert = Array.isArray(rawCert) ? rawCert[0] ?? null : rawCert ?? null;
      const rawMsgs = (
        row as unknown as { enquiry_messages?: EnquiryMessageRecord[] | null }
      ).enquiry_messages;
      const msgs = [...(rawMsgs ?? [])].sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      );
      return {
        ...row,
        fee_amount: row.fee_amount != null ? Number(row.fee_amount) : null,
        custom_qr_url: (row as unknown as { custom_qr_url?: string | null }).custom_qr_url ?? null,
        enquiry_type: (row as unknown as { enquiry_type?: string | null }).enquiry_type ?? null,
        course_name: (row as unknown as { course_name?: string | null }).course_name ?? null,
        branch_name: (row as unknown as { branch_name?: string | null }).branch_name ?? null,
        certificate: cert,
        messages: msgs,
      };
    });

    // Resolve linked certificates via service role if RLS on certificates hides rows from the user JWT
    const missingCertIds = Array.from(
      new Set(
        enquiries
          .filter((e) => e.certificate_id && !e.certificate)
          .map((e) => e.certificate_id as string),
      ),
    );
    if (missingCertIds.length > 0) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: certs } = await supabaseAdmin
          .from("certificates")
          .select(
            "id, certificate_number, title, cert_type, program, issued_at, expires_at, status, verification_token",
          )
          .in("id", missingCertIds);
        if (certs && certs.length > 0) {
          const certMap = new Map(certs.map((c) => [c.id, c]));
          for (const e of enquiries) {
            if (e.certificate_id && !e.certificate) {
              e.certificate = certMap.get(e.certificate_id) ?? null;
            }
          }
        }
      } catch {
        // Optional when admin key is absent
      }
    }

    return {
      schemaReady: true as const,
      enquiries,
    };
  });

const sendMessageSchema = z.object({
  enquiryId: z.string().uuid(),
  body: z.string().trim().min(1, "Enter a message").max(2000),
});

export const sendUserEnquiryMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => sendMessageSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: enquiry, error: lookupError } = await context.supabase
      .from("contact_submissions")
      .select("id, name, email, user_id")
      .eq("id", data.enquiryId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (lookupError) throw new Error(lookupError.message);
    if (!enquiry) throw new Error("Enquiry not found or access denied.");

    const senderName =
      getClaimFullName(context.claims as Record<string, unknown>) ||
      enquiry.name ||
      getClaimEmail(context.claims as Record<string, unknown>) ||
      "Client";

    const { data: inserted, error } = await context.supabase
      .from("enquiry_messages")
      .insert({
        enquiry_id: enquiry.id,
        sender_id: context.userId,
        sender_role: "user",
        sender_name: senderName,
        body: data.body,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return { message: inserted as EnquiryMessageRecord };
  });

const submitUtrSchema = z.object({
  enquiryId: z.string().uuid(),
  utrNumber: z.string().trim().min(4).max(40),
});

export const submitEnquiryUtr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => submitUtrSchema.parse(data))
  .handler(async ({ data, context }) => {
    const cleanedUtr = sanitizeUtrInput(data.utrNumber);
    if (!isValidUtr(cleanedUtr)) {
      throw new Error("Enter a valid UTR / transaction reference (6-32 alphanumeric characters).");
    }

    const { data: enquiry, error: lookupError } = await context.supabase
      .from("contact_submissions")
      .select("id, name, fee_amount, custom_qr_url, upi_id, payment_status, user_id")
      .eq("id", data.enquiryId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (lookupError) throw new Error(lookupError.message);
    if (!enquiry) throw new Error("Enquiry not found or access denied.");

    const hasPaymentConfigured =
      (enquiry.fee_amount != null && Number(enquiry.fee_amount) > 0) ||
      Boolean(enquiry.custom_qr_url) ||
      Boolean(enquiry.upi_id);

    if (!hasPaymentConfigured) {
      throw new Error("Payment QR has not been configured for this enquiry yet.");
    }
    if (enquiry.payment_status === "verified") {
      throw new Error("Payment for this enquiry has already been verified.");
    }

    const now = new Date().toISOString();
    const { error: updateError } = await context.supabase
      .from("contact_submissions")
      .update({
        utr_number: cleanedUtr,
        utr_submitted_at: now,
        payment_status: "utr_submitted",
        status: "payment_submitted",
        payment_failure_reason: null,
      })
      .eq("id", enquiry.id)
      .eq("user_id", context.userId);

    if (updateError) throw new Error(updateError.message);

    const senderName =
      getClaimFullName(context.claims as Record<string, unknown>) ||
      enquiry.name ||
      "Client";

    await context.supabase.from("enquiry_messages").insert({
      enquiry_id: enquiry.id,
      sender_id: context.userId,
      sender_role: "user",
      sender_name: senderName,
      body: `Submitted payment UTR reference: ${cleanedUtr}. Awaiting admin verification.`,
    });

    return { ok: true as const, utrNumber: cleanedUtr };
  });

const updateCertEmailSchema = z.object({
  enquiryId: z.string().uuid(),
  email: z.string().trim().min(3).max(255),
  confirmEmail: z.string().trim().min(3).max(255),
});

export const updateCertificateEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => updateCertEmailSchema.parse(data))
  .handler(async ({ data, context }) => {
    const validation = validateDoubleVerifiedEmail(data.email, data.confirmEmail);
    if (!validation.ok) {
      throw new Error(validation.error || "Please check your certificate email.");
    }

    const { data: enquiry, error: lookupError } = await context.supabase
      .from("contact_submissions")
      .select("id, name, certificate_email, user_id")
      .eq("id", data.enquiryId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (lookupError) throw new Error(lookupError.message);
    if (!enquiry) throw new Error("Enquiry not found or access denied.");

    const { error } = await context.supabase
      .from("contact_submissions")
      .update({
        certificate_email: validation.email,
        certificate_email_verified: true,
      })
      .eq("id", enquiry.id)
      .eq("user_id", context.userId);

    if (error) throw new Error(error.message);

    return {
      ok: true as const,
      certificateEmail: validation.email,
      verified: true as const,
    };
  });
