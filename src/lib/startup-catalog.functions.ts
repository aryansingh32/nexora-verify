import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { getServerEnvVar } from "./mailer.server";

export interface ProgramBranch {
  id: string;
  course_id: string;
  name: string;
  fee_amount: number | null;
  upi_id: string | null;
  custom_qr_url: string | null;
  payment_note: string | null;
  auto_payment_enabled: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface ProgramCourse {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  branches: ProgramBranch[];
}

function makeFallbackBranch(
  b: Omit<ProgramBranch, "auto_payment_enabled">,
): ProgramBranch {
  return { ...b, auto_payment_enabled: false };
}

export const FALLBACK_PROGRAM_CATALOG: ProgramCourse[] = [
  {
    id: "fallback-btech",
    name: "B.Tech",
    sort_order: 1,
    is_active: true,
    branches: [
      { id: "fb-btech-cse", course_id: "fallback-btech", name: "Computer Science & Engineering", fee_amount: 300, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 1, is_active: true },
      { id: "fb-btech-aiml", course_id: "fallback-btech", name: "Artificial Intelligence & Machine Learning", fee_amount: 350, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 2, is_active: true },
      { id: "fb-btech-ds", course_id: "fallback-btech", name: "Data Science & Engineering", fee_amount: 350, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 3, is_active: true },
      { id: "fb-btech-it", course_id: "fallback-btech", name: "Information Technology", fee_amount: 300, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 4, is_active: true },
      { id: "fb-btech-cyber", course_id: "fallback-btech", name: "Cyber Security & Blockchain", fee_amount: 350, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 5, is_active: true },
      { id: "fb-btech-ece", course_id: "fallback-btech", name: "Electronics & Communication Engineering", fee_amount: 450, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 6, is_active: true },
      { id: "fb-btech-ee", course_id: "fallback-btech", name: "Electrical Engineering", fee_amount: 500, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 7, is_active: true },
      { id: "fb-btech-me", course_id: "fallback-btech", name: "Mechanical Engineering", fee_amount: 500, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 8, is_active: true },
      { id: "fb-btech-ce", course_id: "fallback-btech", name: "Civil Engineering", fee_amount: 500, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 9, is_active: true },
      { id: "fb-btech-rob", course_id: "fallback-btech", name: "Robotics & Automation", fee_amount: 450, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 10, is_active: true },
      { id: "fb-btech-bio", course_id: "fallback-btech", name: "Biotechnology & Biomedical", fee_amount: 450, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 11, is_active: true },
      { id: "fb-btech-aero", course_id: "fallback-btech", name: "Aerospace Engineering", fee_amount: 450, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 12, is_active: true },
      { id: "fb-btech-chem", course_id: "fallback-btech", name: "Chemical Engineering", fee_amount: 450, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 13, is_active: true },
      { id: "fb-btech-other", course_id: "fallback-btech", name: "Others", fee_amount: 300, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 14, is_active: true },
    ].map(makeFallbackBranch),
  },
  {
    id: "fallback-bsc",
    name: "B.Sc",
    sort_order: 2,
    is_active: true,
    branches: [
      { id: "fb-bsc-cs", course_id: "fallback-bsc", name: "Computer Science", fee_amount: 250, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 1, is_active: true },
      { id: "fb-bsc-it", course_id: "fallback-bsc", name: "Information Technology", fee_amount: 250, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 2, is_active: true },
      { id: "fb-bsc-ds", course_id: "fallback-bsc", name: "Data Science & Analytics", fee_amount: 300, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 3, is_active: true },
      { id: "fb-bsc-other", course_id: "fallback-bsc", name: "Others", fee_amount: 250, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 4, is_active: true },
    ].map(makeFallbackBranch),
  },
  {
    id: "fallback-bca",
    name: "BCA",
    sort_order: 3,
    is_active: true,
    branches: [
      { id: "fb-bca-ca", course_id: "fallback-bca", name: "Computer Applications", fee_amount: 250, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 1, is_active: true },
      { id: "fb-bca-ai", course_id: "fallback-bca", name: "Artificial Intelligence & Cloud", fee_amount: 300, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 2, is_active: true },
      { id: "fb-bca-other", course_id: "fallback-bca", name: "Others", fee_amount: 250, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 3, is_active: true },
    ].map(makeFallbackBranch),
  },
  {
    id: "fallback-others",
    name: "Others",
    sort_order: 4,
    is_active: true,
    branches: [
      { id: "fb-oth-startup", course_id: "fallback-others", name: "Startup & Entrepreneurial Track", fee_amount: 300, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 1, is_active: true },
      { id: "fb-oth-other", course_id: "fallback-others", name: "Others", fee_amount: 300, upi_id: null, custom_qr_url: null, payment_note: null, sort_order: 2, is_active: true },
    ].map(makeFallbackBranch),
  },
];

function isOpaqueSupabaseKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function normalizeBranch(
  row: Database["public"]["Tables"]["program_branches"]["Row"],
): ProgramBranch {
  return {
    id: row.id,
    course_id: row.course_id,
    name: row.name,
    fee_amount: row.fee_amount != null ? Number(row.fee_amount) : null,
    upi_id: row.upi_id,
    custom_qr_url: row.custom_qr_url,
    payment_note: row.payment_note,
    auto_payment_enabled: Boolean(row.auto_payment_enabled),
    sort_order: row.sort_order,
    is_active: row.is_active,
  };
}

function assembleCatalog(
  courses: Database["public"]["Tables"]["program_courses"]["Row"][],
  branches: Database["public"]["Tables"]["program_branches"]["Row"][],
  activeOnly: boolean,
): ProgramCourse[] {
  const byCourse = new Map<string, ProgramBranch[]>();
  for (const row of branches) {
    if (activeOnly && !row.is_active) continue;
    const list = byCourse.get(row.course_id) ?? [];
    list.push(normalizeBranch(row));
    byCourse.set(row.course_id, list);
  }
  return courses
    .filter((c) => !activeOnly || c.is_active)
    .map((c) => ({
      id: c.id,
      name: c.name,
      sort_order: c.sort_order,
      is_active: c.is_active,
      branches: (byCourse.get(c.id) ?? []).sort(
        (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
      ),
    }))
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

async function fetchProgramTablesRest(): Promise<{
  courses: Database["public"]["Tables"]["program_courses"]["Row"][];
  branches: Database["public"]["Tables"]["program_branches"]["Row"][];
} | null> {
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
      const [cRes, bRes] = await Promise.all([
        fetch(
          `${url}/rest/v1/program_courses?select=*&is_active=eq.true&order=sort_order.asc,name.asc`,
          { headers },
        ),
        fetch(
          `${url}/rest/v1/program_branches?select=*&is_active=eq.true&order=sort_order.asc,name.asc`,
          { headers },
        ),
      ]);
      if (cRes.ok && bRes.ok) {
        const courses =
          (await cRes.json()) as Database["public"]["Tables"]["program_courses"]["Row"][];
        const branches =
          (await bRes.json()) as Database["public"]["Tables"]["program_branches"]["Row"][];
        return { courses, branches };
      }
    } catch {
      // Try next key
    }
  }
  return null;
}

export const getPublicProgramCatalog = createServerFn({ method: "GET" }).handler(
  async () => {
    const raw = await fetchProgramTablesRest();
    if (!raw) {
      return { schemaReady: false as const, courses: FALLBACK_PROGRAM_CATALOG };
    }
    if (raw.courses.length === 0) {
      return { schemaReady: true as const, courses: FALLBACK_PROGRAM_CATALOG };
    }
    return {
      schemaReady: true as const,
      courses: assembleCatalog(raw.courses, raw.branches, true),
    };
  },
);

export const getAdminProgramCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const [cRes, bRes] = await Promise.all([
      context.supabase
        .from("program_courses")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      context.supabase
        .from("program_branches")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

    if (cRes.error || bRes.error) {
      return {
        schemaReady: false as const,
        schemaError: cRes.error?.message || bRes.error?.message || "Tables missing",
        courses: FALLBACK_PROGRAM_CATALOG,
      };
    }

    return {
      schemaReady: true as const,
      courses: assembleCatalog(cRes.data ?? [], bRes.data ?? [], false),
    };
  });

const courseUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(80),
  sortOrder: z.number().int().min(0).max(999).default(10),
  isActive: z.boolean().default(true),
});

export const upsertProgramCourse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => courseUpsertSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const payload = {
      name: data.name,
      sort_order: data.sortOrder,
      is_active: data.isActive,
    };

    if (data.id) {
      const { data: updated, error } = await context.supabase
        .from("program_courses")
        .update(payload)
        .eq("id", data.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return { course: updated };
    }

    const { data: inserted, error } = await context.supabase
      .from("program_courses")
      .upsert(payload, { onConflict: "name" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { course: inserted };
  });

const idOnlySchema = z.object({ id: z.string().uuid() });

export const deleteProgramCourse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idOnlySchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("program_courses")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

const branchUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  courseId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  feeAmount: z.number().min(0).max(1000000).nullable().optional(),
  upiId: z.string().trim().max(120).optional().or(z.literal("")),
  customQrUrl: z.string().trim().max(350000).optional().or(z.literal("")),
  paymentNote: z.string().trim().max(160).optional().or(z.literal("")),
  autoPaymentEnabled: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(999).default(10),
  isActive: z.boolean().default(true),
});

export const upsertProgramBranch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => branchUpsertSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const payload = {
      course_id: data.courseId,
      name: data.name,
      fee_amount:
        data.feeAmount != null && data.feeAmount > 0 ? data.feeAmount : null,
      upi_id: data.upiId || null,
      custom_qr_url: data.customQrUrl || null,
      payment_note: data.paymentNote || null,
      auto_payment_enabled: data.autoPaymentEnabled,
      sort_order: data.sortOrder,
      is_active: data.isActive,
    };

    const runSave = async (body: typeof payload | Omit<typeof payload, "auto_payment_enabled">) => {
      if (data.id) {
        return context.supabase
          .from("program_branches")
          .update(body)
          .eq("id", data.id)
          .select("*")
          .single();
      }
      return context.supabase
        .from("program_branches")
        .upsert(body, { onConflict: "course_id,name" })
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

    if (error || !saved) throw new Error(error?.message || "Could not save branch.");
    return { branch: normalizeBranch(saved) };
  });

const branchAutoPaySchema = z.object({
  id: z.string().uuid(),
  enabled: z.boolean(),
});

export const toggleBranchAutoPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => branchAutoPaySchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data: updated, error } = await context.supabase
      .from("program_branches")
      .update({ auto_payment_enabled: data.enabled })
      .eq("id", data.id)
      .select("*")
      .single();

    if (error) {
      if (error.message.includes("auto_payment_enabled")) {
        throw new Error(
          "Run migration 20261218011500_manual_cert_attach_and_auto_payment.sql in Supabase SQL Editor to enable branch Auto Payment toggles.",
        );
      }
      throw new Error(error.message);
    }
    return { branch: normalizeBranch(updated) };
  });

const bulkCourseAutoPaySchema = z.object({
  courseId: z.string().uuid(),
  enabled: z.boolean(),
});

export const bulkSetCourseAutoPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => bulkCourseAutoPaySchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { error } = await context.supabase
      .from("program_branches")
      .update({ auto_payment_enabled: data.enabled })
      .eq("course_id", data.courseId);

    if (error) {
      if (error.message.includes("auto_payment_enabled")) {
        throw new Error(
          "Run migration 20261218011500_manual_cert_attach_and_auto_payment.sql in Supabase SQL Editor to toggle Auto Payment.",
        );
      }
      throw new Error(error.message);
    }
    return { ok: true as const, enabled: data.enabled };
  });

export const deleteProgramBranch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idOnlySchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("program_branches")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export interface GlobalPaymentSettings {
  defaultFeeAmount: number | null;
  upiId: string | null;
  customQrUrl: string | null;
  paymentNote: string | null;
  schemaReady: boolean;
}

export const getAdminGlobalPaymentSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GlobalPaymentSettings> => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const { data, error } = await context.supabase
      .from("payment_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    if (error) {
      return {
        defaultFeeAmount: 300,
        upiId: null,
        customQrUrl: null,
        paymentNote: "Nexora Program Fee",
        schemaReady: false,
      };
    }

    return {
      defaultFeeAmount: data?.default_fee_amount != null ? Number(data.default_fee_amount) : null,
      upiId: data?.upi_id ?? null,
      customQrUrl: data?.custom_qr_url ?? null,
      paymentNote: data?.payment_note ?? null,
      schemaReady: true,
    };
  });

const globalPaymentSchema = z.object({
  defaultFeeAmount: z.number().min(0).max(1000000).nullable().optional(),
  upiId: z.string().trim().max(120).optional().or(z.literal("")),
  customQrUrl: z.string().trim().max(350000).optional().or(z.literal("")),
  paymentNote: z.string().trim().max(160).optional().or(z.literal("")),
});

export const upsertGlobalPaymentSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => globalPaymentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const m = await import("./admin.server");
    await m.assertAdmin(context.supabase, context.userId);

    const payload = {
      id: "default",
      default_fee_amount:
        data.defaultFeeAmount != null && data.defaultFeeAmount > 0 ? data.defaultFeeAmount : null,
      upi_id: data.upiId || null,
      custom_qr_url: data.customQrUrl || null,
      payment_note: data.paymentNote || null,
    };

    const { error } = await context.supabase
      .from("payment_settings")
      .upsert(payload, { onConflict: "id" });

    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
