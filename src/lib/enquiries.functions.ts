import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateDoubleVerifiedEmail } from "./email-validation";
import {
  CERTIFICATE_PHOTO_MAX_BYTES,
  CERTIFICATE_PHOTO_STORAGE_MAX_BYTES,
  CERTIFICATE_PHOTO_TYPES,
} from "./enquiry-photo";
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
  certificate_photo_path: string | null;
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
          .ilike("email", userEmail.replace(/[\\%_*]/g, "\\$&"));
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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("contact_submissions")
      .update({
        utr_number: cleanedUtr,
        utr_submitted_at: now,
        payment_status: "utr_submitted",
        status: "payment_submitted",
        payment_failure_reason: null,
      })
      .eq("id", enquiry.id)
      .eq("user_id", context.userId)
      .eq("payment_status", enquiry.payment_status)
      .select("id")
      .maybeSingle();

    if (updateError) throw new Error(updateError.message);
    if (!updated) throw new Error("Payment status changed. Refresh the enquiry and try again.");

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

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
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

const enquiryPhotoIdSchema = z.object({ enquiryId: z.string().uuid() });

export const uploadEnquiryCertificatePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Choose a certificate photo.");
    const { enquiryId } = enquiryPhotoIdSchema.parse({ enquiryId: data.get("enquiryId") });
    const photo = data.get("photo");
    if (
      !(photo instanceof File) ||
      !CERTIFICATE_PHOTO_TYPES.includes(photo.type) ||
      photo.size === 0 ||
      photo.size > CERTIFICATE_PHOTO_MAX_BYTES
    ) {
      throw new Error("Choose a JPG or PNG image up to 5 MB.");
    }
    if (photo.size > CERTIFICATE_PHOTO_STORAGE_MAX_BYTES) {
      throw new Error("The photo exceeds the compressed upload limit. Choose a smaller image.");
    }
    return { enquiryId, photo };
  })
  .handler(async ({ data, context }) => {
    const { enquiryId, photo } = data;
    const { data: enquiry, error } = await context.supabase
      .from("contact_submissions")
      .select("id, payment_status, certificate_id, certificate_photo_path")
      .eq("id", enquiryId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (error) throw new Error("Could not check the enquiry. Try again.");
    if (!enquiry) throw new Error("Enquiry not found or access denied.");
    if (enquiry.payment_status !== "verified") throw new Error("Upload opens after payment is confirmed.");
    if (enquiry.certificate_id) throw new Error("Your certificate has already been issued.");

    const header = new Uint8Array(await photo.slice(0, 8).arrayBuffer());
    const signature = photo.type === "image/png"
      ? [137, 80, 78, 71, 13, 10, 26, 10]
      : [255, 216, 255];
    if (!signature.every((byte, index) => byte === header[index])) {
      throw new Error("This file could not be read as a JPG or PNG image.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { certificatePhotoStorage, removeCertificatePhoto, removeUnattachedCertificatePhoto } =
      await import("./enquiry-photo.server");
    const extension = photo.type === "image/png" ? "png" : "jpg";
    const path = `${enquiryId}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await certificatePhotoStorage().upload(path, photo, {
      contentType: photo.type,
    });
    if (uploadError) throw new Error("Could not upload the photo. Try again.");

    const update = supabaseAdmin.from("contact_submissions")
      .update({ certificate_photo_path: path })
      .eq("id", enquiryId)
      .eq("user_id", context.userId)
      .eq("payment_status", "verified")
      .is("certificate_id", null);
    const { data: updated, error: updateError } = await (enquiry.certificate_photo_path
      ? update.eq("certificate_photo_path", enquiry.certificate_photo_path)
      : update.is("certificate_photo_path", null)
    ).select("id").maybeSingle();

    if (updateError) throw new Error("Could not save the photo. Refresh the enquiry and try again.");
    if (!updated) {
      await removeCertificatePhoto(path);
      throw new Error("The enquiry changed. Refresh it before uploading again.");
    }
    if (enquiry.certificate_photo_path) await removeUnattachedCertificatePhoto(enquiry.certificate_photo_path);
    return { ok: true as const };
  });

export const getEnquiryCertificatePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => enquiryPhotoIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    // Enquiry RLS allows the owner and administrators to read the photo reference.
    const { data: enquiry, error } = await context.supabase
      .from("contact_submissions")
      .select("certificate_photo_path")
      .eq("id", data.enquiryId)
      .maybeSingle();
    if (error || !enquiry?.certificate_photo_path) throw new Error("Certificate photo unavailable.");
    const { signCertificatePhoto } = await import("./enquiry-photo.server");
    return signCertificatePhoto(enquiry.certificate_photo_path);
  });
