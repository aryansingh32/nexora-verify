import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { COMPANY } from "./company";
import { getServerEnvVar, sendServerEmail } from "./mailer.server";

export const contactSchema = z.object({
  enquiryType: z.enum(["project", "training", "startup"]).default("project"),
  name: z.string().trim().min(2, "Please enter your name").max(100),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email address").max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  service: z.string().trim().max(120).optional().or(z.literal("")),
  courseName: z.string().trim().max(120).optional().or(z.literal("")),
  branchName: z.string().trim().max(120).optional().or(z.literal("")),
  budget: z.string().trim().max(60).optional().or(z.literal("")),
  message: z.string().trim().min(20, "Please give us at least a couple of sentences").max(2000),
  accessToken: z.string().optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;

export interface SubmitEnquiryResult {
  ok: true;
  enquiryId?: string;
  dbSaved: boolean;
  schemaReady: boolean;
  autoEmailSent: boolean;
  autoPaymentActivated?: boolean;
  provider?: string;
}

function buildPlainText(data: ContactInput): string {
  const typeLabel =
    data.enquiryType === "startup"
      ? "Startup & Entrepreneurial Guide"
      : data.enquiryType === "training"
        ? "Training & Certification"
        : "Project Enquiry";
  return [
    `Type: ${typeLabel}`,
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Company: ${data.company || "-"}`,
    `Phone: ${data.phone || "-"}`,
    `Service: ${data.service || "-"}`,
    ...(data.courseName ? [`Course: ${data.courseName}`] : []),
    ...(data.branchName ? [`Branch: ${data.branchName}`] : []),
    `Budget: ${data.budget || "-"}`,
    "",
    "Message:",
    data.message,
  ].join("\n");
}

async function resolveVerifiedUserId(
  url: string,
  publishableKey: string | undefined,
  explicitToken?: string,
): Promise<{ userId: string | null; token: string | null }> {
  let token = explicitToken?.trim() || "";
  if (!token) {
    try {
      const request = getRequest();
      const authHeader = request?.headers?.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        token = authHeader.slice(7).trim();
      } else {
        const cookieHeader = request?.headers?.get("cookie") || "";
        const match = cookieHeader
          .split(";")
          .map((p) => p.trim())
          .find((p) => p.startsWith("nexora_access_token="));
        if (match) {
          token = decodeURIComponent(match.slice("nexora_access_token=".length));
        }
      }
    } catch {
      // Request headers may not be available in all contexts
    }
  }

  if (!token || token.split(".").length !== 3 || !publishableKey) {
    return { userId: null, token: null };
  }

  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.ok) {
      const userJson = (await res.json()) as { id?: string };
      if (userJson?.id) {
        return { userId: String(userJson.id), token };
      }
    }
  } catch (err) {
    console.warn("[contact] Unable to verify user JWT:", err);
  }
  return { userId: null, token: null };
}

async function postEnquiryRow(
  url: string,
  apiKey: string,
  bearerToken: string | null,
  payload: Record<string, unknown>,
  returnRepresentation: boolean,
): Promise<{ ok: boolean; status: number; errText: string; id?: string }> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    "Content-Type": "application/json",
    Prefer: returnRepresentation ? "return=representation" : "return=minimal",
  };
  if (bearerToken) {
    headers["Authorization"] = `Bearer ${bearerToken}`;
  } else if (!apiKey.startsWith("sb_")) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  const res = await fetch(`${url}/rest/v1/contact_submissions`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  if (res.ok) {
    if (returnRepresentation) {
      const json = (await res.json().catch(() => null)) as Array<{ id?: string }> | null;
      const insertedId = json?.[0]?.id;
      return {
        ok: true,
        status: res.status,
        errText: "",
        ...(insertedId ? { id: insertedId } : {}),
      };
    }
    return { ok: true, status: res.status, errText: "" };
  }

  const errText = await res.text().catch(() => "");
  return { ok: false, status: res.status, errText };
}

async function saveEnquiryToSupabase(
  data: ContactInput,
): Promise<{
  dbSaved: boolean;
  schemaReady: boolean;
  enquiryId?: string;
  autoPaymentActivated: boolean;
}> {
  const url = getServerEnvVar("SUPABASE_URL") || getServerEnvVar("VITE_SUPABASE_URL");
  if (!url) return { dbSaved: false, schemaReady: false, autoPaymentActivated: false };

  const publishableKey =
    getServerEnvVar("SUPABASE_PUBLISHABLE_KEY") ||
    getServerEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY");
  const serviceKey =
    getServerEnvVar("SUPABASE_SERVICE_ROLE_KEY") || getServerEnvVar("SUPABASE_SECRET_KEY");

  const resolvedService =
    data.enquiryType === "startup"
      ? data.service || "Startup & Entrepreneurial Guide, Training & Support"
      : data.service || "";

  const [{ userId, token }, paymentMod] = await Promise.all([
    resolveVerifiedUserId(url, publishableKey, data.accessToken),
    import("./payment-resolution.server"),
  ]);

  const autoPay = await paymentMod.resolveAutoPaymentForSubmission({
    service: resolvedService || null,
    course_name: data.courseName || null,
    branch_name: data.branchName || null,
  });

  const basePayload = {
    name: data.name,
    company: data.company || null,
    email: data.email.toLowerCase(),
    phone: data.phone || null,
    service: resolvedService || null,
    budget: data.budget || null,
    message: data.message,
  };

  // Enquiries stay in 'submitted' with no QR/fee unless per-service or per-branch Auto Payment is enabled.
  const extendedPayload = {
    ...basePayload,
    enquiry_type: data.enquiryType,
    course_name: data.courseName || null,
    branch_name: data.branchName || null,
    user_id: userId,
    status: autoPay ? "payment_pending" : "submitted",
    payment_status: autoPay ? "pending" : "none",
    fee_amount: autoPay ? autoPay.feeAmount : null,
    upi_id: autoPay ? autoPay.upiId : null,
    custom_qr_url: autoPay ? autoPay.customQrUrl : null,
    payment_note: autoPay ? autoPay.paymentNote : null,
    certificate_email: data.email.toLowerCase(),
    certificate_email_verified: false,
  };

  const logAutoPaymentWelcome = async (enquiryId?: string) => {
    if (!autoPay || !enquiryId || !serviceKey) return;
    try {
      const amountLabel =
        autoPay.feeAmount && autoPay.feeAmount > 0
          ? `INR ${autoPay.feeAmount.toLocaleString("en-IN")}`
          : "Payment QR";
      const headers: Record<string, string> = {
        apikey: serviceKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      };
      if (!serviceKey.startsWith("sb_")) {
        headers["Authorization"] = `Bearer ${serviceKey}`;
      }
      await fetch(`${url}/rest/v1/enquiry_messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          enquiry_id: enquiryId,
          sender_role: "admin",
          sender_name: "Nexora Billing",
          body: `Instant payment enabled for ${autoPay.sourceLabel} (${amountLabel}${
            autoPay.upiId ? ` · ${autoPay.upiId}` : ""
          }). Scan the QR code below and submit your UTR number to continue.`,
        }),
      });
    } catch {
      // Non-fatal informational thread message
    }
  };

  const attempts: Array<{ apiKey: string; bearer: string | null; canRead: boolean }> = [];
  if (token && publishableKey && userId) {
    attempts.push({ apiKey: publishableKey, bearer: token, canRead: true });
  }
  if (serviceKey) {
    attempts.push({ apiKey: serviceKey, bearer: null, canRead: true });
  }
  if (publishableKey) {
    attempts.push({ apiKey: publishableKey, bearer: null, canRead: false });
  }

  for (const attempt of attempts) {
    try {
      const res = await postEnquiryRow(
        url,
        attempt.apiKey,
        attempt.bearer,
        extendedPayload,
        attempt.canRead,
      );
      if (res.ok) {
        await logAutoPaymentWelcome(res.id);
        return {
          dbSaved: true,
          schemaReady: true,
          autoPaymentActivated: Boolean(autoPay),
          ...(res.id ? { enquiryId: res.id } : {}),
        };
      }

      // Retry without optional migration columns in case the DB schema is behind
      if (
        res.status === 400 &&
        (res.errText.includes("custom_qr_url") ||
          res.errText.includes("enquiry_type") ||
          res.errText.includes("course_name") ||
          res.errText.includes("branch_name"))
      ) {
        const trimmedExtended = { ...extendedPayload } as Record<string, unknown>;
        if (res.errText.includes("custom_qr_url")) delete trimmedExtended["custom_qr_url"];
        if (res.errText.includes("enquiry_type")) delete trimmedExtended["enquiry_type"];
        if (
          res.errText.includes("course_name") ||
          res.errText.includes("branch_name")
        ) {
          delete trimmedExtended["course_name"];
          delete trimmedExtended["branch_name"];
        }
        const midRes = await postEnquiryRow(
          url,
          attempt.apiKey,
          attempt.bearer,
          trimmedExtended,
          attempt.canRead,
        );
        if (midRes.ok) {
          await logAutoPaymentWelcome(midRes.id);
          return {
            dbSaved: true,
            schemaReady: true,
            autoPaymentActivated: Boolean(autoPay),
            ...(midRes.id ? { enquiryId: midRes.id } : {}),
          };
        }
      }

      if (
        res.status === 400 &&
        (res.errText.includes("column") || res.errText.includes("PGRST204"))
      ) {
        const fallbackRes = await postEnquiryRow(
          url,
          attempt.apiKey,
          attempt.bearer,
          basePayload,
          attempt.canRead,
        );
        if (fallbackRes.ok) {
          return {
            dbSaved: true,
            schemaReady: false,
            autoPaymentActivated: false,
            ...(fallbackRes.id ? { enquiryId: fallbackRes.id } : {}),
          };
        }
      }

      console.warn(`[contact] Supabase insert failed (${res.status}):`, res.errText);
    } catch (err) {
      console.warn("[contact] Supabase insert error:", err);
    }
  }

  return { dbSaved: false, schemaReady: false, autoPaymentActivated: false };
}

export const submitEnquiry = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => contactSchema.parse(data))
  .handler(async ({ data }): Promise<SubmitEnquiryResult> => {
    const subject = `New Enquiry from ${data.name}${data.service ? ` (${data.service})` : ""}`;
    const [saveResult, mailResult] = await Promise.all([
      saveEnquiryToSupabase(data),
      sendServerEmail({
        to: COMPANY.email,
        toName: COMPANY.shortName,
        replyTo: data.email,
        replyToName: data.name,
        subject,
        text: buildPlainText(data),
        relayFields: {
          name: data.name,
          email: data.email,
          company: data.company,
          phone: data.phone,
          service: data.service,
          budget: data.budget,
          message: data.message,
        },
      }),
    ]);

    if (!saveResult.dbSaved && !mailResult.sent) {
      throw new Error("We could not record your enquiry right now. Please try again.");
    }

    return {
      ok: true,
      ...(saveResult.enquiryId ? { enquiryId: saveResult.enquiryId } : {}),
      dbSaved: saveResult.dbSaved,
      schemaReady: saveResult.schemaReady,
      autoEmailSent: mailResult.sent,
      autoPaymentActivated: saveResult.autoPaymentActivated,
      ...(mailResult.provider ? { provider: mailResult.provider } : {}),
    };
  });
