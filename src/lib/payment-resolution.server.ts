import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getServerEnvVar } from "./mailer.server";
import { FALLBACK_PROGRAM_CATALOG } from "./startup-catalog.functions";

export interface ResolvedPaymentPreset {
  sourceLabel: string;
  feeAmount: number | null;
  upiId: string | null;
  customQrUrl: string | null;
  paymentNote: string | null;
  autoPaymentEnabled: boolean;
}

export interface ResolvedGlobalPayment {
  feeAmount: number | null;
  upiId: string | null;
  customQrUrl: string | null;
  paymentNote: string | null;
}

export interface EnquiryPaymentOptions {
  courseDefault: ResolvedPaymentPreset | null;
  globalPayment: ResolvedGlobalPayment | null;
  autoPaymentEnabled: boolean;
}

export interface AutoPaymentAssignment {
  sourceLabel: string;
  feeAmount: number | null;
  upiId: string | null;
  customQrUrl: string | null;
  paymentNote: string | null;
}

function isOpaqueSupabaseKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function buildRestHeaders(apiKey: string, bearerToken?: string | null): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  if (bearerToken) {
    headers["Authorization"] = `Bearer ${bearerToken}`;
  } else if (!isOpaqueSupabaseKey(apiKey)) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }
  return headers;
}

/**
 * Resolves global fallback, per-course/branch fee & auto-payment setting,
 * and per-service fee & auto-payment setting for an enquiry.
 */
export async function resolveEnquiryPaymentOptions(
  supabase: SupabaseClient<Database>,
  enquiry: {
    service?: string | null;
    course_name?: string | null;
    branch_name?: string | null;
  },
): Promise<EnquiryPaymentOptions> {
  let globalPayment: ResolvedGlobalPayment | null = null;

  try {
    const { data: gp } = await supabase
      .from("payment_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    if (gp) {
      globalPayment = {
        feeAmount: gp.default_fee_amount != null ? Number(gp.default_fee_amount) : null,
        upiId: gp.upi_id ?? null,
        customQrUrl: gp.custom_qr_url ?? null,
        paymentNote: gp.payment_note ?? null,
      };
    }
  } catch {
    // Table may not exist yet before migration
  }

  let branchAutoPayment: boolean | null = null;
  let serviceAutoPayment: boolean | null = null;
  let courseDefault: ResolvedPaymentPreset | null = null;

  if (enquiry.course_name && enquiry.branch_name) {
    try {
      const { data: cRow } = await supabase
        .from("program_courses")
        .select("id, name")
        .ilike("name", enquiry.course_name)
        .maybeSingle();
      if (cRow?.id) {
        const { data: bRow } = await supabase
          .from("program_branches")
          .select("*")
          .eq("course_id", cRow.id)
          .ilike("name", enquiry.branch_name)
          .maybeSingle();
        if (bRow) {
          branchAutoPayment = Boolean(
            (bRow as unknown as { auto_payment_enabled?: boolean | null }).auto_payment_enabled,
          );
          courseDefault = {
            sourceLabel: `${enquiry.course_name} · ${enquiry.branch_name}`,
            feeAmount: bRow.fee_amount != null ? Number(bRow.fee_amount) : null,
            upiId: bRow.upi_id ?? globalPayment?.upiId ?? null,
            customQrUrl: bRow.custom_qr_url ?? globalPayment?.customQrUrl ?? null,
            paymentNote: bRow.payment_note ?? `${enquiry.course_name} — ${enquiry.branch_name}`,
            autoPaymentEnabled: branchAutoPayment,
          };
        }
      }
    } catch {
      // Fallback below
    }

    if (!courseDefault) {
      const fbC = FALLBACK_PROGRAM_CATALOG.find(
        (c) => c.name.toLowerCase() === enquiry.course_name!.toLowerCase(),
      );
      const fbB = fbC?.branches.find(
        (b) => b.name.toLowerCase() === enquiry.branch_name!.toLowerCase(),
      );
      if (fbB) {
        branchAutoPayment = Boolean(fbB.auto_payment_enabled);
        courseDefault = {
          sourceLabel: `${enquiry.course_name} · ${enquiry.branch_name}`,
          feeAmount: fbB.fee_amount,
          upiId: fbB.upi_id ?? globalPayment?.upiId ?? null,
          customQrUrl: fbB.custom_qr_url ?? globalPayment?.customQrUrl ?? null,
          paymentNote: `${enquiry.course_name} — ${enquiry.branch_name}`,
          autoPaymentEnabled: branchAutoPayment,
        };
      }
    }
  }

  if (enquiry.service) {
    try {
      const { data: sRow } = await supabase
        .from("services")
        .select("*")
        .ilike("title", enquiry.service)
        .maybeSingle();
      if (sRow) {
        serviceAutoPayment = Boolean(
          (sRow as unknown as { auto_payment_enabled?: boolean | null }).auto_payment_enabled,
        );
        if (!courseDefault) {
          courseDefault = {
            sourceLabel: sRow.title,
            feeAmount: sRow.default_fee_amount != null ? Number(sRow.default_fee_amount) : null,
            upiId: sRow.upi_id ?? globalPayment?.upiId ?? null,
            customQrUrl: sRow.custom_qr_url ?? globalPayment?.customQrUrl ?? null,
            paymentNote: sRow.payment_note ?? sRow.title,
            autoPaymentEnabled: serviceAutoPayment,
          };
        } else {
          // Inherit service UPI / QR when branch leaves them blank
          courseDefault = {
            ...courseDefault,
            upiId: courseDefault.upiId ?? sRow.upi_id ?? globalPayment?.upiId ?? null,
            customQrUrl:
              courseDefault.customQrUrl ?? sRow.custom_qr_url ?? globalPayment?.customQrUrl ?? null,
          };
        }
      }
    } catch {
      // Optional
    }
  }

  // Branch-wise toggle takes precedence for course+branch enquiries; otherwise service-wise toggle applies.
  const autoPaymentEnabled =
    branchAutoPayment !== null ? branchAutoPayment : Boolean(serviceAutoPayment);

  return { courseDefault, globalPayment, autoPaymentEnabled };
}

/**
 * Resolves whether an incoming public enquiry has Auto Payment enabled and returns
 * playable payment credentials if so (or null to keep the enquiry in pending review).
 */
export async function resolveAutoPaymentForSubmission(enquiry: {
  service?: string | null;
  course_name?: string | null;
  branch_name?: string | null;
}): Promise<AutoPaymentAssignment | null> {
  const url = getServerEnvVar("SUPABASE_URL") || getServerEnvVar("VITE_SUPABASE_URL");
  const serviceKey =
    getServerEnvVar("SUPABASE_SERVICE_ROLE_KEY") || getServerEnvVar("SUPABASE_SECRET_KEY");
  const publishableKey =
    getServerEnvVar("SUPABASE_PUBLISHABLE_KEY") ||
    getServerEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY");

  const apiKey = serviceKey || publishableKey;
  if (!url || !apiKey) return null;

  const headers = buildRestHeaders(apiKey);

  // Fetch payment_settings with service key if available (table is admin-only under RLS)
  let globalPayment: ResolvedGlobalPayment | null = null;
  if (serviceKey) {
    try {
      const gpRes = await fetch(
        `${url}/rest/v1/payment_settings?select=*&id=eq.default&limit=1`,
        { headers: buildRestHeaders(serviceKey) },
      );
      if (gpRes.ok) {
        const gpRows = (await gpRes.json()) as Array<
          Database["public"]["Tables"]["payment_settings"]["Row"]
        >;
        const gp = gpRows[0];
        if (gp) {
          globalPayment = {
            feeAmount: gp.default_fee_amount != null ? Number(gp.default_fee_amount) : null,
            upiId: gp.upi_id ?? null,
            customQrUrl: gp.custom_qr_url ?? null,
            paymentNote: gp.payment_note ?? null,
          };
        }
      }
    } catch {
      // Optional
    }
  }

  let branchPreset: ResolvedPaymentPreset | null = null;
  if (enquiry.course_name && enquiry.branch_name) {
    try {
      const cRes = await fetch(
        `${url}/rest/v1/program_courses?select=id,name&name=ilike.${encodeURIComponent(enquiry.course_name)}&limit=1`,
        { headers },
      );
      if (cRes.ok) {
        const cRows = (await cRes.json()) as Array<{ id: string; name: string }>;
        if (cRows[0]?.id) {
          const bRes = await fetch(
            `${url}/rest/v1/program_branches?select=*&course_id=eq.${encodeURIComponent(cRows[0].id)}&name=ilike.${encodeURIComponent(enquiry.branch_name)}&limit=1`,
            { headers },
          );
          if (bRes.ok) {
            const bRows = (await bRes.json()) as Array<
              Database["public"]["Tables"]["program_branches"]["Row"]
            >;
            const bRow = bRows[0];
            if (bRow) {
              branchPreset = {
                sourceLabel: `${enquiry.course_name} · ${enquiry.branch_name}`,
                feeAmount: bRow.fee_amount != null ? Number(bRow.fee_amount) : null,
                upiId: bRow.upi_id ?? null,
                customQrUrl: bRow.custom_qr_url ?? null,
                paymentNote: bRow.payment_note ?? `${enquiry.course_name} — ${enquiry.branch_name}`,
                autoPaymentEnabled: Boolean(bRow.auto_payment_enabled),
              };
            }
          }
        }
      }
    } catch {
      // Ignore transient errors
    }
  }

  let servicePreset: ResolvedPaymentPreset | null = null;
  if (enquiry.service) {
    try {
      const sRes = await fetch(
        `${url}/rest/v1/services?select=*&title=ilike.${encodeURIComponent(enquiry.service)}&limit=1`,
        { headers },
      );
      if (sRes.ok) {
        const sRows = (await sRes.json()) as Array<
          Database["public"]["Tables"]["services"]["Row"]
        >;
        const sRow = sRows[0];
        if (sRow) {
          servicePreset = {
            sourceLabel: sRow.title,
            feeAmount: sRow.default_fee_amount != null ? Number(sRow.default_fee_amount) : null,
            upiId: sRow.upi_id ?? null,
            customQrUrl: sRow.custom_qr_url ?? null,
            paymentNote: sRow.payment_note ?? sRow.title,
            autoPaymentEnabled: Boolean(sRow.auto_payment_enabled),
          };
        }
      }
    } catch {
      // Ignore transient errors
    }
  }

  // Branch setting governs course+branch submissions; service setting governs non-branch submissions.
  const isAutoEnabled = branchPreset
    ? branchPreset.autoPaymentEnabled
    : Boolean(servicePreset?.autoPaymentEnabled);

  if (!isAutoEnabled) return null;

  const feeAmount =
    branchPreset?.feeAmount ??
    servicePreset?.feeAmount ??
    globalPayment?.feeAmount ??
    null;
  const upiId =
    branchPreset?.upiId ||
    servicePreset?.upiId ||
    globalPayment?.upiId ||
    null;
  const customQrUrl =
    branchPreset?.customQrUrl ||
    servicePreset?.customQrUrl ||
    globalPayment?.customQrUrl ||
    null;
  const paymentNote =
    branchPreset?.paymentNote ||
    servicePreset?.paymentNote ||
    globalPayment?.paymentNote ||
    enquiry.service ||
    null;

  const hasCustomQr = Boolean(customQrUrl);
  const hasFeeAndUpi = Boolean(feeAmount && feeAmount > 0 && upiId && upiId.trim().length >= 3);
  if (!hasCustomQr && !hasFeeAndUpi) {
    return null;
  }

  return {
    sourceLabel: branchPreset?.sourceLabel || servicePreset?.sourceLabel || enquiry.service || "Enquiry",
    feeAmount: feeAmount && feeAmount > 0 ? feeAmount : null,
    upiId: upiId?.trim() || null,
    customQrUrl: customQrUrl?.trim() || null,
    paymentNote: paymentNote?.trim() || null,
  };
}
