import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  adminEnquiryMessageSchema,
  attachEnquiryCertificateSchema,
  certificateSchema,
  enquiryFeeSchema,
  enquiryStageSchema,
  holderSchema,
  idSchema,
  issueEnquiryCertificateSchema,
  listSchema,
  revokeSchema,
  searchManualCertificatesSchema,
  statusSchema,
  verifyPaymentSchema,
} from "./admin.schemas";
import { COMPANY } from "./company";

export const getAdminStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    return m.fetchStats(context.supabase);
  });

export const getHolders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => listSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    return m.listHolders(context.supabase, data);
  });

export const getHolder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { data: holder, error } = await context.supabase
      .from("holders")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const { data: certificates } = await context.supabase
      .from("certificates")
      .select("*")
      .eq("holder_id", data.id)
      .order("issued_at", { ascending: false });
    return { holder, certificates: certificates ?? [] };
  });

export const upsertHolder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => holderSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    return m.saveHolder(context.supabase, data);
  });

export const setHolderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => statusSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("holders")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const, status: data.status };
  });


export const getCertificates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => listSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    return m.listCertificates(context.supabase, data);
  });

export const getCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { data: certificate, error } = await context.supabase
      .from("certificates")
      .select("*, holders(id, name, email, organization)")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const { data: logs } = await context.supabase
      .from("verification_logs")
      .select("id, result, verified_at")
      .eq("certificate_id", data.id)
      .order("verified_at", { ascending: false })
      .limit(10);
    return { certificate, logs: logs ?? [] };
  });

export const getAdminCertificatePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { data: certificate, error } = await context.supabase.from("certificates")
      .select("certificate_photo_path").eq("id", data.id).single();
    if (error) throw new Error("Could not load the certificate photo.");
    if (!certificate.certificate_photo_path) return null;
    const { signCertificatePhoto } = await import("./enquiry-photo.server");
    return signCertificatePhoto(certificate.certificate_photo_path);
  });

export const upsertCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => certificateSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { id } = await m.saveCertificate(context.supabase, data);
    return { id };
  });

export const revokeCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => revokeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("certificates")
      .update({
        status: "revoked",
        revoked_at: new Date().toISOString(),
        revocation_reason: data.reason || "Revoked by administrator.",
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const reinstateCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("certificates")
      .update({ status: "valid", revoked_at: null, revocation_reason: null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const regenerateToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const token = m.generateToken();
    const { error } = await context.supabase
      .from("certificates")
      .update({ verification_token: token, token_issued_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { token };
  });

export const getVerificationLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => listSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    let query = context.supabase.from("verification_logs").select("*", { count: "exact" });
    if (data.status && data.status !== "all") query = query.eq("result", data.status);
    if (data.search) query = query.ilike("certificate_number", `%${data.search}%`);
    const from = (data.page - 1) * data.pageSize;
    const { data: rows, count, error } = await query
      .order("verified_at", { ascending: false })
      .range(from, from + data.pageSize - 1);
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], total: count ?? 0 };
  });

export const getEnquiries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => listSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const from = (data.page - 1) * data.pageSize;

    const applyFilters = <T extends { or: (f: string) => T; eq: (c: string, v: string) => T }>(
      q: T,
    ) => {
      let next = q;
      if (data.search) {
        const s = `%${data.search}%`;
        next = next.or(
          `name.ilike.${s},email.ilike.${s},company.ilike.${s},service.ilike.${s},message.ilike.${s}`,
        );
      }
      if (data.status && data.status !== "all") {
        next = next.eq("status", data.status);
      }
      return next;
    };

    const extended = await applyFilters(
      context.supabase
        .from("contact_submissions")
        .select(
          "*, certificates(id, certificate_number, title, verification_token, status, issued_at), enquiry_messages(id)",
          { count: "exact" },
        ),
    )
      .order("created_at", { ascending: false })
      .range(from, from + data.pageSize - 1);

    if (!extended.error) {
      const normalized = (extended.data ?? []).map((row) => {
        const rawCert = (row as unknown as { certificates?: unknown }).certificates;
        const certificate = Array.isArray(rawCert) ? rawCert[0] ?? null : rawCert ?? null;
        const rawMsgs = (row as unknown as { enquiry_messages?: Array<{ id: string }> | null })
          .enquiry_messages;
        return {
          ...row,
          fee_amount: row.fee_amount != null ? Number(row.fee_amount) : null,
          certificate,
          message_count: rawMsgs?.length ?? 0,
        };
      });
      return { rows: normalized, total: extended.count ?? 0, schemaReady: true };
    }

    // Fallback if extended migration is not yet applied
    let basicQuery = context.supabase
      .from("contact_submissions")
      .select("*", { count: "exact" });
    if (data.search) {
      const s = `%${data.search}%`;
      basicQuery = basicQuery.or(
        `name.ilike.${s},email.ilike.${s},company.ilike.${s},service.ilike.${s},message.ilike.${s}`,
      );
    }
    const basic = await basicQuery
      .order("created_at", { ascending: false })
      .range(from, from + data.pageSize - 1);
    if (basic.error) throw new Error(basic.error.message);
    return { rows: basic.data ?? [], total: basic.count ?? 0, schemaReady: false };
  });

export const deleteEnquiry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const removeEnquiry = (db: typeof context.supabase) => db.from("contact_submissions")
      .delete().eq("id", data.id).select("certificate_photo_path").maybeSingle();
    let result = await removeEnquiry(context.supabase);
    if (result.error) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      result = await removeEnquiry(supabaseAdmin);
      if (result.error) throw new Error(result.error.message);
    }
    if (result.data?.certificate_photo_path) {
      const { removeUnattachedCertificatePhoto } = await import("./enquiry-photo.server");
      await removeUnattachedCertificatePhoto(result.data.certificate_photo_path);
    }
    return { ok: true as const };
  });

export const getAdminEnquiryDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data: enquiry, error } = await context.supabase
      .from("contact_submissions")
      .select("*, certificates(id, certificate_number, title, cert_type, program, issued_at, status, verification_token)")
      .eq("id", data.id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!enquiry) throw new Error("Enquiry not found.");

    const p = await import("./payment-resolution.server");
    const [{ data: messages, error: msgError }, paymentOptions] = await Promise.all([
      context.supabase
        .from("enquiry_messages")
        .select("*")
        .eq("enquiry_id", data.id)
        .order("created_at", { ascending: true }),
      p.resolveEnquiryPaymentOptions(context.supabase, {
        service: enquiry.service,
        course_name: (enquiry as unknown as { course_name?: string | null }).course_name ?? null,
        branch_name: (enquiry as unknown as { branch_name?: string | null }).branch_name ?? null,
      }),
    ]);

    const rawCert = (enquiry as unknown as { certificates?: unknown }).certificates;
    const certificate = Array.isArray(rawCert) ? rawCert[0] ?? null : rawCert ?? null;

    return {
      enquiry: {
        ...enquiry,
        fee_amount: enquiry.fee_amount != null ? Number(enquiry.fee_amount) : null,
      },
      certificate,
      messages: msgError ? [] : (messages ?? []),
      courseDefault: paymentOptions.courseDefault,
      globalPayment: paymentOptions.globalPayment,
      autoPaymentEnabled: paymentOptions.autoPaymentEnabled,
    };
  });

export const sendAdminEnquiryMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => adminEnquiryMessageSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data: enquiry, error: lookupError } = await context.supabase
      .from("contact_submissions")
      .select("id, status")
      .eq("id", data.id)
      .maybeSingle();
    if (lookupError) throw new Error(lookupError.message);
    if (!enquiry) throw new Error("Enquiry not found.");

    const { data: inserted, error } = await context.supabase
      .from("enquiry_messages")
      .insert({
        enquiry_id: data.id,
        sender_id: context.userId,
        sender_role: "admin",
        sender_name: "Nexora Support",
        body: data.body,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    if (enquiry.status === "submitted") {
      await context.supabase
        .from("contact_submissions")
        .update({ status: "in_review" })
        .eq("id", data.id);
    }

    return { message: inserted };
  });

export const setEnquiryFee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => enquiryFeeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    if (data.mode === "clear") {
      const { error } = await context.supabase
        .from("contact_submissions")
        .update({
          fee_amount: null,
          upi_id: null,
          custom_qr_url: null,
          payment_note: null,
          payment_status: "none",
          status: "in_review",
          utr_number: null,
          utr_submitted_at: null,
          payment_verified_at: null,
          payment_failure_reason: null,
        })
        .eq("id", data.id);
      if (error) throw new Error(error.message);

      await context.supabase.from("enquiry_messages").insert({
        enquiry_id: data.id,
        sender_id: context.userId,
        sender_role: "admin",
        sender_name: "Nexora Verification",
        body: "Payment requirement cleared; enquiry returned to review.",
      });
      return { ok: true as const };
    }

    let feeAmount = data.feeAmount ?? 0;
    let upiId = data.upiId?.trim() || "";
    let customQrUrl = data.customQrUrl?.trim() || "";
    let paymentNote = data.paymentNote?.trim() || "";

    if (data.mode === "course_default" || data.mode === "global") {
      const { data: enquiry } = await context.supabase
        .from("contact_submissions")
        .select("*")
        .eq("id", data.id)
        .maybeSingle();
      if (!enquiry) throw new Error("Enquiry not found.");

      const p = await import("./payment-resolution.server");
      const opts = await p.resolveEnquiryPaymentOptions(context.supabase, {
        service: enquiry.service,
        course_name: (enquiry as unknown as { course_name?: string | null }).course_name ?? null,
        branch_name: (enquiry as unknown as { branch_name?: string | null }).branch_name ?? null,
      });

      const chosen = data.mode === "course_default" ? opts.courseDefault : opts.globalPayment;
      if (!chosen) {
        throw new Error(
          data.mode === "course_default"
            ? "No course/service default fee or QR is configured yet."
            : "No global payment QR / fee is configured yet.",
        );
      }

      if (!feeAmount && chosen.feeAmount) feeAmount = chosen.feeAmount;
      if (!upiId && chosen.upiId) upiId = chosen.upiId;
      if (!customQrUrl && chosen.customQrUrl) customQrUrl = chosen.customQrUrl;
      if (!paymentNote && chosen.paymentNote) paymentNote = chosen.paymentNote;
    }

    const hasCustomQr = Boolean(customQrUrl);
    const hasUpi = upiId.length >= 3;
    const hasFee = feeAmount > 0;

    if (!hasFee && !hasCustomQr) {
      throw new Error("Provide a fee amount (> 0) or upload a payment QR image.");
    }
    if (!hasUpi && !hasCustomQr) {
      throw new Error("Provide a receiving UPI ID or upload a custom payment QR image.");
    }

    const { error } = await context.supabase
      .from("contact_submissions")
      .update({
        fee_amount: hasFee ? feeAmount : null,
        upi_id: upiId || null,
        custom_qr_url: customQrUrl || null,
        payment_note: paymentNote || null,
        payment_status: "pending",
        status: "payment_pending",
        utr_number: null,
        utr_submitted_at: null,
        payment_verified_at: null,
        payment_failure_reason: null,
      })
      .eq("id", data.id);

    if (error) throw new Error(error.message);

    const amountLabel = hasFee
      ? `INR ${feeAmount.toLocaleString("en-IN")}`
      : "Custom Payment QR";
    await context.supabase.from("enquiry_messages").insert({
      enquiry_id: data.id,
      sender_id: context.userId,
      sender_role: "admin",
      sender_name: "Nexora Verification",
      body: `Enquiry verified and qualified for payment (${amountLabel}${hasUpi ? ` · ${upiId}` : ""}).${paymentNote ? ` Note: ${paymentNote}.` : ""} Please scan the QR code in My Enquiries and submit your UTR number.`,
    });

    return { ok: true as const };
  });

export const verifyEnquiryPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => verifyPaymentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data: enquiry, error: lookupError } = await context.supabase
      .from("contact_submissions")
      .select("id, utr_number")
      .eq("id", data.id)
      .maybeSingle();

    if (lookupError) throw new Error(lookupError.message);
    if (!enquiry) throw new Error("Enquiry not found.");

    if (data.approved && !enquiry.utr_number) {
      throw new Error("Cannot verify payment before the client submits a UTR reference.");
    }

    const now = new Date().toISOString();
    const failReason =
      data.reason?.trim() ||
      "UTR reference could not be matched with our bank statement. Please verify and resubmit.";

    const { error } = await context.supabase
      .from("contact_submissions")
      .update(
        data.approved
          ? {
              payment_status: "verified",
              status: "verified",
              payment_verified_at: now,
              payment_failure_reason: null,
            }
          : {
              payment_status: "failed",
              status: "payment_failed",
              payment_verified_at: null,
              payment_failure_reason: failReason,
            },
      )
      .eq("id", data.id);

    if (error) throw new Error(error.message);

    await context.supabase.from("enquiry_messages").insert({
      enquiry_id: data.id,
      sender_id: context.userId,
      sender_role: "admin",
      sender_name: "Nexora Verification",
      body: data.approved
        ? `Payment verified for UTR ${enquiry.utr_number}. You can now upload your certificate photo and confirm your delivery email in My Enquiries.`
        : `Payment verification failed for UTR ${enquiry.utr_number || "submitted"}. Reason: ${failReason}`,
    });

    return { ok: true as const };
  });

async function linkEnquiryCertificate(
  supabase: Parameters<typeof import("./admin.server").assertAdmin>[0],
  enquiry: Pick<import("@/integrations/supabase/types").Tables<"contact_submissions">,
    "id" | "certificate_id" | "certificate_photo_path" | "certificate_email">,
  certificateId: string,
  includesPhoto = false,
) {
  let link = supabase
    .from("contact_submissions")
    .update({ certificate_id: certificateId, status: "completed", certificate_sent_at: null })
    .eq("id", enquiry.id);
  link = enquiry.certificate_id
    ? link.eq("certificate_id", enquiry.certificate_id)
    : link.is("certificate_id", null);
  if (enquiry.certificate_photo_path) {
    link = link.eq("certificate_photo_path", enquiry.certificate_photo_path)
      .eq("certificate_email_verified", true);
    link = enquiry.certificate_email
      ? link.eq("certificate_email", enquiry.certificate_email)
      : link.is("certificate_email", null);
  } else {
    link = link.is("certificate_photo_path", null);
  }
  if (includesPhoto) link = link.eq("payment_status", "verified");

  const { data, error } = await link.select("id").maybeSingle();
  if (error) throw new Error("Could not confirm issuance. Refresh the enquiry before trying again.");
  return Boolean(data);
}

async function dispatchEnquiryCertificateNotification(params: {
  supabase: Parameters<typeof import("./admin.server").assertAdmin>[0];
  userId: string;
  enquiry: {
    id: string;
    name: string;
    email: string;
    service: string | null;
    certificate_email?: string | null;
  };
  cert: {
    id: string;
    certificate_number: string;
    title: string;
    program: string | null;
    issued_at: string;
    verification_token: string;
  };
  actionLabel: string;
  siteOrigin?: string | undefined;
}) {
  const { supabase, userId, enquiry, cert, actionLabel, siteOrigin } = params;
  const deliveryEmail = (enquiry.certificate_email || enquiry.email).trim().toLowerCase();

  const { getServerEnvVar, sendServerEmail } = await import("./mailer.server");
  const origin = (
    siteOrigin ||
    getServerEnvVar("SITE_URL") ||
    "https://nexoradigitalsolutions.me"
  ).replace(/\/$/, "");
  const verifyPath = `/verify/${cert.verification_token}`;
  const verifyUrl = `${origin}${verifyPath}`;

  const emailSubject = `Your ${COMPANY.shortName} Certificate (${cert.certificate_number})`;
  const emailText = [
    `Hello ${enquiry.name},`,
    "",
    `Your ${COMPANY.shortName} certificate has been issued.`,
    "",
    `Certificate Title: ${cert.title}`,
    `Certificate Number: ${cert.certificate_number}`,
    `Program / Service: ${cert.program || enquiry.service || "Advisory & Training"}`,
    `Issued Date: ${cert.issued_at}`,
    "",
    `Verification link: ${verifyUrl}`,
    "",
    `You can also view this credential inside My Enquiries at ${origin}/my-enquiries.`,
    "",
    `Regards,`,
    COMPANY.name,
  ].join("\n");

  const mailResult = await sendServerEmail({
    to: deliveryEmail,
    toName: enquiry.name,
    replyTo: COMPANY.email,
    replyToName: COMPANY.shortName,
    subject: emailSubject,
    text: emailText,
  });

  if (mailResult.sent) {
    const { error } = await supabase.from("contact_submissions")
      .update({ certificate_sent_at: new Date().toISOString() })
      .eq("id", enquiry.id)
      .eq("certificate_id", cert.id);
    if (error) console.error("Could not record certificate email delivery", error.message);
  }

  await supabase.from("enquiry_messages").insert({
    enquiry_id: enquiry.id,
    sender_id: userId,
    sender_role: "admin",
    sender_name: "Nexora Registry",
    body: `${actionLabel} certificate ${cert.certificate_number} (${cert.title}) for ${deliveryEmail}. Verification link: ${verifyUrl}${
      mailResult.sent ? ` (Dispatched via ${mailResult.provider})` : ""
    }`,
  });

  const mailtoUrl = `mailto:${encodeURIComponent(deliveryEmail)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailText)}`;

  return {
    ok: true as const,
    certificate: cert,
    deliveryEmail,
    emailSent: mailResult.sent,
    emailProvider: mailResult.provider,
    verifyPath,
    verifyUrl,
    mailtoUrl,
  };
}

export const searchAdminCertificates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => searchManualCertificatesSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data: rows, error } = await context.supabase
      .from("certificates")
      .select(
        "id, certificate_number, title, cert_type, program, issued_at, status, verification_token, created_at, holders(id, name, email, organization)",
      )
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw new Error(error.message);

    const q = (data.search || "").trim().toLowerCase();
    const normalized = (rows ?? []).map((row) => {
      const rawHolder = (row as unknown as { holders?: unknown }).holders;
      const holder = (Array.isArray(rawHolder) ? rawHolder[0] ?? null : rawHolder ?? null) as {
        id: string;
        name: string;
        email: string;
        organization: string | null;
      } | null;
      return {
        id: row.id,
        certificate_number: row.certificate_number,
        title: row.title,
        cert_type: row.cert_type,
        program: row.program,
        issued_at: row.issued_at,
        status: row.status,
        verification_token: row.verification_token,
        holder,
      };
    });

    const filtered = q
      ? normalized.filter((c) => {
          const haystack = [
            c.certificate_number,
            c.title,
            c.cert_type,
            c.program || "",
            c.holder?.name || "",
            c.holder?.email || "",
            c.holder?.organization || "",
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(q);
        })
      : normalized;

    return { certificates: filtered.slice(0, data.limit) };
  });

export const attachEnquiryCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => attachEnquiryCertificateSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const [{ data: enquiry, error: enqErr }, { data: cert, error: certErr }] = await Promise.all([
      context.supabase.from("contact_submissions").select("*").eq("id", data.id).maybeSingle(),
      context.supabase
        .from("certificates")
        .select("id, certificate_number, title, program, issued_at, status, verification_token")
        .eq("id", data.certificateId)
        .maybeSingle(),
    ]);

    if (enqErr) throw new Error(enqErr.message);
    if (!enquiry) throw new Error("Enquiry not found.");
    if (certErr) throw new Error(certErr.message);
    if (!cert) throw new Error("Selected certificate was not found.");
    if (cert.status === "revoked") {
      throw new Error("Selected certificate is revoked. Reinstate it first or pick another certificate.");
    }

    if (enquiry.certificate_photo_path && !enquiry.certificate_email_verified) {
      throw new Error("Ask the client to confirm their certificate delivery email in My Enquiries before linking.");
    }
    if (!await linkEnquiryCertificate(context.supabase, enquiry, cert.id)) {
      throw new Error("The enquiry changed. Review the latest details before linking the certificate.");
    }

    return dispatchEnquiryCertificateNotification({
      supabase: context.supabase,
      userId: context.userId,
      enquiry,
      cert,
      actionLabel: "Linked",
      siteOrigin: data.siteOrigin,
    });
  });

export const issueEnquiryCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => issueEnquiryCertificateSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data: enquiry, error: lookupError } = await context.supabase
      .from("contact_submissions")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();

    if (lookupError) throw new Error(lookupError.message);
    if (!enquiry) throw new Error("Enquiry not found.");

    if (enquiry.certificate_id !== (data.expectedCertificateId ?? null)) {
      throw new Error("The linked certificate changed. Refresh the enquiry before issuing another certificate.");
    }
    if (enquiry.certificate_photo_path && !enquiry.certificate_email_verified) {
      throw new Error("Ask the client to confirm their certificate delivery email in My Enquiries before issuing.");
    }
    if (data.photoPath && (enquiry.payment_status !== "verified" || enquiry.certificate_photo_path !== data.photoPath)) {
      throw new Error("The certificate photo changed or payment is no longer confirmed. Review the enquiry and try again.");
    }

    const deliveryEmail = (enquiry.certificate_email || enquiry.email).trim().toLowerCase();

    // Reuse holder with matching email if present; otherwise create a holder record.
    const { data: existingHolder } = await context.supabase
      .from("holders")
      .select("id")
      .ilike("email", deliveryEmail)
      .maybeSingle();

    let holderId = existingHolder?.id;
    if (!holderId) {
      const { data: createdHolder, error: holderErr } = await context.supabase
        .from("holders")
        .insert({
          name: enquiry.name,
          email: deliveryEmail,
          phone: enquiry.phone || null,
          organization: enquiry.company || null,
          holder_type: enquiry.service?.toLowerCase().includes("startup") ? "Trainee" : "Client",
          status: "active",
        })
        .select("id")
        .single();
      if (holderErr) throw new Error(holderErr.message);
      holderId = createdHolder.id;
    }

    const { certificate: certRecord } = await m.saveCertificate(context.supabase, {
      holderId,
      title: data.title,
      certType: data.certType,
      program: data.program ?? enquiry.service ?? "",
      internshipPeriod: data.internshipPeriod,
      description: data.description,
      organization: data.organization ?? (enquiry.company || COMPANY.shortName),
      issuedAt: data.issuedAt ?? new Date().toISOString().slice(0, 10),
      expiresAt: data.expiresAt,
      status: "valid",
    }, data.photoPath ?? undefined);
    if (!certRecord) throw new Error("Could not issue the certificate. Try again.");

    // Link before sending mail so a competing issue or photo replacement cannot send a stale certificate.
    if (!await linkEnquiryCertificate(context.supabase, enquiry, certRecord.id, Boolean(data.photoPath))) {
      await context.supabase.from("certificates").delete().eq("id", certRecord.id);
      throw new Error("The enquiry changed. Review the latest details before issuing the certificate.");
    }

    return dispatchEnquiryCertificateNotification({
      supabase: context.supabase,
      userId: context.userId,
      enquiry,
      cert: certRecord,
      actionLabel: "Issued",
      siteOrigin: data.siteOrigin,
    });
  });

export const markEnquiryCertificateSent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("contact_submissions")
      .update({ certificate_sent_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setEnquiryStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => enquiryStageSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { error } = await context.supabase
      .from("contact_submissions")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    const stageMessages: Record<string, string> = {
      training:
        "Your enquiry has moved into the Training stage. Upon completion, your certificate will be issued to your verified email.",
      verified: "Payment status confirmed. Ready for the Training stage.",
      in_review: "An advisor is actively reviewing your enquiry.",
    };
    const msg = stageMessages[data.status];
    if (msg) {
      await context.supabase.from("enquiry_messages").insert({
        enquiry_id: data.id,
        sender_id: context.userId,
        sender_role: "admin",
        sender_name: "Nexora Team",
        body: msg,
      });
    }

    return { ok: true as const, status: data.status };
  });

export const whoAmI = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { userId: context.userId, isAdmin: Boolean(data) };
  });
