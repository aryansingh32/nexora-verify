import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { SERVICES } from "./company";
import { getServerEnvVar } from "./mailer.server";

export interface CatalogService {
  id?: string;
  slug: string;
  title: string;
  summary: string;
  solves: string;
  deliverables: string[];
  tags: string[];
  use_cases: string[];
  default_fee_amount: number | null;
  upi_id: string | null;
  custom_qr_url: string | null;
  payment_note: string | null;
  auto_payment_enabled: boolean;
  is_active: boolean;
  sort_order: number;
}

export const FALLBACK_CATALOG_SERVICES: CatalogService[] = [
  ...SERVICES.map((s, idx) => ({
    slug: s.slug,
    title: s.title,
    summary: s.summary,
    solves: s.solves,
    deliverables: [...s.deliverables],
    tags: [...s.tags],
    use_cases: [...s.useCases],
    default_fee_amount: null,
    upi_id: null,
    custom_qr_url: null,
    payment_note: null,
    auto_payment_enabled: false,
    is_active: true,
    sort_order: idx + 1,
  })),
  {
    slug: "startup-support",
    title: "Startup & Entrepreneurial Guide, Training & Support",
    summary:
      "Structured venture guidance, founder training workshops, and dedicated execution support from idea through scale.",
    solves:
      "Founders burning time and budget on unclear architecture choices or lacking hands-on technical mentorship.",
    deliverables: [
      "Venture & technical architecture review",
      "Founder & team hands-on workshops",
      "MVP launch & deployment roadmap",
      "Ongoing execution advisory",
    ],
    tags: ["Mentorship", "Workshops", "MVP", "Advisory"],
    use_cases: [
      "Zero-to-one MVP scoping & mentoring",
      "Founder engineering readiness training",
    ],
    default_fee_amount: null,
    upi_id: null,
    custom_qr_url: null,
    payment_note: null,
    auto_payment_enabled: false,
    is_active: true,
    sort_order: 9,
  },
];

function isOpaqueSupabaseKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

async function fetchPublicServicesRest(): Promise<CatalogService[] | null> {
  const url = getServerEnvVar("SUPABASE_URL") || getServerEnvVar("VITE_SUPABASE_URL");
  const keys = [
    getServerEnvVar("SUPABASE_PUBLISHABLE_KEY") ||
      getServerEnvVar("VITE_SUPABASE_PUBLISHABLE_KEY"),
    getServerEnvVar("SUPABASE_SERVICE_ROLE_KEY") || getServerEnvVar("SUPABASE_SECRET_KEY"),
  ].filter((k): k is string => Boolean(k));
  if (!url || keys.length === 0) return null;

  for (const key of keys) {
    try {
      const headers: Record<string, string> = { apikey: key };
      if (!isOpaqueSupabaseKey(key)) {
        headers["Authorization"] = `Bearer ${key}`;
      }
      const res = await fetch(
        `${url}/rest/v1/services?select=*&is_active=eq.true&order=sort_order.asc,created_at.asc`,
        { headers },
      );
      if (res.ok) {
        const rows = (await res.json()) as Database["public"]["Tables"]["services"]["Row"][];
        return rows.map(normalizeRow);
      }
    } catch {
      // Try next configured key
    }
  }
  return null;
}

function normalizeRow(row: Database["public"]["Tables"]["services"]["Row"]): CatalogService {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    solves: row.solves,
    deliverables: row.deliverables ?? [],
    tags: row.tags ?? [],
    use_cases: row.use_cases ?? [],
    default_fee_amount: row.default_fee_amount != null ? Number(row.default_fee_amount) : null,
    upi_id: row.upi_id,
    custom_qr_url: row.custom_qr_url,
    payment_note: row.payment_note,
    auto_payment_enabled: Boolean(row.auto_payment_enabled),
    is_active: row.is_active,
    sort_order: row.sort_order,
  };
}

export const getPublicServicesCatalog = createServerFn({ method: "GET" }).handler(
  async () => {
    const rows = await fetchPublicServicesRest();
    if (!rows) {
      return { schemaReady: false as const, services: FALLBACK_CATALOG_SERVICES };
    }
    if (rows.length === 0) {
      return { schemaReady: true as const, services: FALLBACK_CATALOG_SERVICES };
    }
    return {
      schemaReady: true as const,
      services: rows,
    };
  },
);

export const getAdminServicesCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data, error } = await context.supabase
      .from("services")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      return {
        schemaReady: false as const,
        schemaError: error.message,
        services: FALLBACK_CATALOG_SERVICES,
      };
    }

    return {
      schemaReady: true as const,
      services: (data ?? []).map(normalizeRow),
    };
  });

const serviceUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  title: z.string().trim().min(2).max(140),
  summary: z.string().trim().max(500).default(""),
  solves: z.string().trim().max(500).default(""),
  deliverables: z.array(z.string().trim().min(1)).max(12).default([]),
  tags: z.array(z.string().trim().min(1)).max(12).default([]),
  useCases: z.array(z.string().trim().min(1)).max(8).default([]),
  defaultFeeAmount: z.number().min(0).max(1000000).nullable().optional(),
  upiId: z.string().trim().max(120).optional().or(z.literal("")),
  customQrUrl: z.string().trim().max(350000).optional().or(z.literal("")),
  paymentNote: z.string().trim().max(160).optional().or(z.literal("")),
  autoPaymentEnabled: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(10),
});

export const upsertServiceItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => serviceUpsertSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const payload = {
      slug: data.slug,
      title: data.title,
      summary: data.summary,
      solves: data.solves,
      deliverables: data.deliverables,
      tags: data.tags,
      use_cases: data.useCases,
      default_fee_amount:
        data.defaultFeeAmount != null && data.defaultFeeAmount > 0
          ? data.defaultFeeAmount
          : null,
      upi_id: data.upiId || null,
      custom_qr_url: data.customQrUrl || null,
      payment_note: data.paymentNote || null,
      auto_payment_enabled: data.autoPaymentEnabled,
      is_active: data.isActive,
      sort_order: data.sortOrder,
    };

    const runSave = async (body: typeof payload | Omit<typeof payload, "auto_payment_enabled">) => {
      if (data.id) {
        return context.supabase
          .from("services")
          .update(body)
          .eq("id", data.id)
          .select("*")
          .single();
      }
      return context.supabase
        .from("services")
        .upsert(body, { onConflict: "slug" })
        .select("*")
        .single();
    };

    let { data: saved, error } = await runSave(payload);
    if (error?.message?.includes("auto_payment_enabled")) {
      if (data.autoPaymentEnabled) {
        throw new Error(
          "Database column auto_payment_enabled is missing. Run migration 20261218011500_manual_cert_attach_and_auto_payment.sql in Supabase first.",
        );
      }
      const { auto_payment_enabled: _omit, ...fallbackBody } = payload;
      const retry = await runSave(fallbackBody);
      saved = retry.data;
      error = retry.error;
    }

    if (error || !saved) throw new Error(error?.message || "Could not save service.");
    return { service: normalizeRow(saved) };
  });

const serviceAutoPaySchema = z.object({
  id: z.string().uuid(),
  enabled: z.boolean(),
});

export const toggleServiceAutoPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => serviceAutoPaySchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data: updated, error } = await context.supabase
      .from("services")
      .update({ auto_payment_enabled: data.enabled })
      .eq("id", data.id)
      .select("*")
      .single();

    if (error) {
      if (error.message.includes("auto_payment_enabled")) {
        throw new Error(
          "Run migration 20261218011500_manual_cert_attach_and_auto_payment.sql in Supabase SQL Editor to enable Auto Payment toggles.",
        );
      }
      throw new Error(error.message);
    }
    return { service: normalizeRow(updated) };
  });

const serviceIdSchema = z.object({ id: z.string().uuid() });

export const deleteServiceItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => serviceIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { error } = await context.supabase.from("services").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
