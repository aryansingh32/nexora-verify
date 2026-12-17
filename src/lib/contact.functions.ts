import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { COMPANY } from "./company";
import { getServerEnvVar, sendServerEmail } from "./mailer.server";

export const contactSchema = z.object({
  enquiryType: z.enum(["project", "training"]).default("project"),
  name: z.string().trim().min(2, "Please enter your name").max(100),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email address").max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  service: z.string().trim().max(120).optional().or(z.literal("")),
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
  provider?: string;
}

function buildPlainText(data: ContactInput): string {
  return [
    `Type: ${data.enquiryType === "training" ? "Training & Certification" : "Project Enquiry"}`,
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

interface ServicePaymentDefaults {
  fee_amount?: number | null;
  upi_id?: string | null;
  custom_qr_url?: string | null;
  payment_note?: string | null;
}

async function lookupServicePaymentDefaults(
  url: string,
  apiKey: string | undefined,
  serviceTitle?: string,
): Promise<ServicePaymentDefaults | null> {
  if (!apiKey || !serviceTitle?.trim()) return null;
  try {
    const q = new URLSearchParams({
      select: "default_fee_amount,upi_id,custom_qr_url,payment_note,is_active",
      title: `ilike.${serviceTitle.trim()}`,
      is_active: "eq.true",
      limit: "1",
    });
    const headers: Record<string, string> = { apikey: apiKey };
    if (!apiKey.startsWith("sb_")) {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }
    const res = await fetch(`${url}/rest/v1/services?${q.toString()}`, { headers });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      default_fee_amount: number | null;
      upi_id: string | null;
      custom_qr_url: string | null;
      payment_note: string | null;
    }>;
    const row = rows[0];
    if (!row) return null;
    const hasFee = row.default_fee_amount != null && Number(row.default_fee_amount) > 0;
    const hasQr = Boolean(row.custom_qr_url) || Boolean(row.upi_id && hasFee);
    if (!hasFee && !hasQr) return null;
    return {
      fee_amount: hasFee ? Number(row.default_fee_amount) : null,
      upi_id: row.upi_id,
      custom_qr_url: row.custom_qr_url,
      payment_note: row.payment_note,
    };
  } catch {
    return null;
  }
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
): Promise<{ dbSaved: boolean; schemaReady: boolean; enquiryId?: string }> {
  const url = getServerEnvVar("SUPABASE_URL") || getServerEnvVar("VITE_SUPABASE_URL");
  if (!url) return { dbSaved: false, schemaReady: false };

  const publishableKey =
    getServerEnvVar("SUPABASE_PUBLISHABLE_KEY") ||
    getServerEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY");
  const serviceKey =
    getServerEnvVar("SUPABASE_SERVICE_ROLE_KEY") || getServerEnvVar("SUPABASE_SECRET_KEY");

  const isTraining = data.enquiryType === "training";
  const [{ userId, token }, servicePayment] = await Promise.all([
    resolveVerifiedUserId(url, publishableKey, data.accessToken),
    isTraining
      ? lookupServicePaymentDefaults(url, serviceKey || publishableKey, data.service)
      : Promise.resolve(null),
  ]);

  const basePayload = {
    name: data.name,
    company: data.company || null,
    email: data.email.toLowerCase(),
    phone: data.phone || null,
    service: data.service || null,
    budget: data.budget || null,
    message: data.message,
  };

  const hasAutoPayment = Boolean(servicePayment);
  const extendedPayload = {
    ...basePayload,
    enquiry_type: data.enquiryType,
    user_id: userId,
    status: hasAutoPayment ? "payment_pending" : "submitted",
    payment_status: hasAutoPayment ? "pending" : "none",
    certificate_email: data.email.toLowerCase(),
    certificate_email_verified: false,
    ...(servicePayment
      ? {
          fee_amount: servicePayment.fee_amount ?? null,
          upi_id: servicePayment.upi_id ?? null,
          custom_qr_url: servicePayment.custom_qr_url ?? null,
          payment_note: servicePayment.payment_note ?? null,
        }
      : {}),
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
        return {
          dbSaved: true,
          schemaReady: true,
          ...(res.id ? { enquiryId: res.id } : {}),
        };
      }

      // Retry without optional migration columns in case the DB schema is behind
      if (
        res.status === 400 &&
        (res.errText.includes("custom_qr_url") || res.errText.includes("enquiry_type"))
      ) {
        const trimmedExtended = { ...extendedPayload } as Record<string, unknown>;
        if (res.errText.includes("custom_qr_url")) delete trimmedExtended["custom_qr_url"];
        if (res.errText.includes("enquiry_type")) delete trimmedExtended["enquiry_type"];
        const midRes = await postEnquiryRow(
          url,
          attempt.apiKey,
          attempt.bearer,
          trimmedExtended,
          attempt.canRead,
        );
        if (midRes.ok) {
          return {
            dbSaved: true,
            schemaReady: true,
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
            ...(fallbackRes.id ? { enquiryId: fallbackRes.id } : {}),
          };
        }
      }

      console.warn(`[contact] Supabase insert failed (${res.status}):`, res.errText);
    } catch (err) {
      console.warn("[contact] Supabase insert error:", err);
    }
  }

  return { dbSaved: false, schemaReady: false };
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
      ...(mailResult.provider ? { provider: mailResult.provider } : {}),
    };
  });
