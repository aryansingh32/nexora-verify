import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  adminEnquiryMessageSchema,
  certificateSchema,
  enquiryFeeSchema,
  enquiryStageSchema,
  holderSchema,
  idSchema,
  issueEnquiryCertificateSchema,
  listSchema,
  revokeSchema,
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

export const upsertCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => certificateSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    return m.saveCertificate(context.supabase, data);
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
    const { error } = await context.supabase
      .from("contact_submissions")
      .delete()
      .eq("id", data.id);
    if (!error) return { ok: true as const };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: adminError } = await supabaseAdmin
      .from("contact_submissions")
      .delete()
      .eq("id", data.id);
    if (adminError) throw new Error(adminError.message);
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

    const { data: messages, error: msgError } = await context.supabase
      .from("enquiry_messages")
      .select("*")
      .eq("enquiry_id", data.id)
      .order("created_at", { ascending: true });

    const rawCert = (enquiry as unknown as { certificates?: unknown }).certificates;
    const certificate = Array.isArray(rawCert) ? rawCert[0] ?? null : rawCert ?? null;

    return {
      enquiry: {
        ...enquiry,
        fee_amount: enquiry.fee_amount != null ? Number(enquiry.fee_amount) : null,
      },
      certificate,
      messages: msgError ? [] : (messages ?? []),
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

    const hasCustomQr = Boolean(data.customQrUrl?.trim());
    const hasUpi = Boolean(data.upiId?.trim() && data.upiId.trim().length >= 3);
    const hasPayment = data.feeAmount > 0 || hasCustomQr;

    if (hasPayment && !hasUpi && !hasCustomQr) {
      throw new Error("Provide a receiving UPI ID or upload a custom payment QR image.");
    }

    const { error } = await context.supabase
      .from("contact_submissions")
      .update({
        fee_amount: data.feeAmount > 0 ? data.feeAmount : null,
        upi_id: hasPayment ? (data.upiId?.trim() || null) : null,
        custom_qr_url: hasPayment ? (data.customQrUrl?.trim() || null) : null,
        payment_note: data.paymentNote || null,
        payment_status: hasPayment ? "pending" : "none",
        status: hasPayment ? "payment_pending" : "in_review",
        utr_number: null,
        utr_submitted_at: null,
        payment_verified_at: null,
        payment_failure_reason: null,
      })
      .eq("id", data.id);

    if (error) throw new Error(error.message);

    const amountLabel =
      data.feeAmount > 0
        ? `INR ${data.feeAmount.toLocaleString("en-IN")}`
        : "Custom Payment QR";
    await context.supabase.from("enquiry_messages").insert({
      enquiry_id: data.id,
      sender_id: context.userId,
      sender_role: "admin",
      sender_name: "Nexora Billing",
      body: hasPayment
        ? `Payment QR enabled (${amountLabel}${hasUpi ? ` · ${data.upiId?.trim()}` : ""}).${data.paymentNote ? ` Note: ${data.paymentNote}.` : ""} Please scan the QR in My Enquiries and submit your UTR number.`
        : "Service fee cleared; no payment is required for this enquiry.",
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
        ? `Payment verified for UTR ${enquiry.utr_number}. Next stage: Training, followed by Certification — please verify your certificate delivery email.`
        : `Payment verification failed for UTR ${enquiry.utr_number || "submitted"}. Reason: ${failReason}`,
    });

    return { ok: true as const };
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

    const today = new Date().toISOString().slice(0, 10);
    let certRecord: { id: string; certificate_number: string; verification_token: string } | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const certificate_number = await m.nextCertificateNumber(context.supabase);
      const { data: insertedCert, error: certErr } = await context.supabase
        .from("certificates")
        .insert({
          holder_id: holderId,
          certificate_number,
          title: data.title,
          cert_type: data.certType,
          program: data.program || enquiry.service || null,
          description: data.description || null,
          organization: enquiry.company || COMPANY.shortName,
          issued_at: today,
          status: "valid",
          verification_token: m.generateToken(),
        })
        .select("id, certificate_number, verification_token")
        .single();
      if (!certErr && insertedCert) {
        certRecord = insertedCert;
        break;
      }
      if (certErr && !certErr.message.includes("duplicate key")) {
        throw new Error(certErr.message);
      }
    }

    if (!certRecord) {
      throw new Error("Could not issue certificate right now. Please try again.");
    }

    const { getServerEnvVar, sendServerEmail } = await import("./mailer.server");
    const origin = (
      data.siteOrigin ||
      getServerEnvVar("SITE_URL") ||
      "https://nexoradigitalsolutions.me"
    ).replace(/\/$/, "");
    const verifyPath = `/verify/${certRecord.verification_token}`;
    const verifyUrl = `${origin}${verifyPath}`;

    const emailSubject = `Your ${COMPANY.shortName} Certificate (${certRecord.certificate_number})`;
    const emailText = [
      `Hello ${enquiry.name},`,
      "",
      `Your ${COMPANY.shortName} certificate has been issued.`,
      "",
      `Certificate Title: ${data.title}`,
      `Certificate Number: ${certRecord.certificate_number}`,
      `Program / Service: ${data.program || enquiry.service || "Advisory & Training"}`,
      `Issued Date: ${today}`,
      "",
      `Verify & Download Link: ${verifyUrl}`,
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

    const { error: updateErr } = await context.supabase
      .from("contact_submissions")
      .update({
        certificate_id: certRecord.id,
        status: "completed",
        ...(mailResult.sent ? { certificate_sent_at: new Date().toISOString() } : {}),
      })
      .eq("id", enquiry.id);

    if (updateErr) throw new Error(updateErr.message);

    await context.supabase.from("enquiry_messages").insert({
      enquiry_id: enquiry.id,
      sender_id: context.userId,
      sender_role: "admin",
      sender_name: "Nexora Registry",
      body: `Issued certificate ${certRecord.certificate_number} (${data.title}) for ${deliveryEmail}. Verification link: ${verifyUrl}${
        mailResult.sent ? ` (Dispatched via ${mailResult.provider})` : ""
      }`,
    });

    const mailtoUrl = `mailto:${encodeURIComponent(deliveryEmail)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailText)}`;

    return {
      ok: true as const,
      certificate: certRecord,
      deliveryEmail,
      emailSent: mailResult.sent,
      emailProvider: mailResult.provider,
      verifyPath,
      verifyUrl,
      mailtoUrl,
    };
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
