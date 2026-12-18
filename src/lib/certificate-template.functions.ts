import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { certificateTemplateInputSchema, type CertificateTemplate } from "./certificate-template";

export const getCertificateTemplates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CertificateTemplate[]> => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);

    const { data, error } = await context.supabase
      .from("certificate_templates")
      .select("id, name, fields")
      .order("name")
      .order("id");

    if (error) throw new Error("Could not load certificate templates.");
    return data.flatMap((row) => {
      const parsed = certificateTemplateInputSchema.safeParse(row);
      return parsed.success ? [{ id: row.id, ...parsed.data }] : [];
    });
  });

export const saveCertificateTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => certificateTemplateInputSchema.parse(input))
  .handler(async ({ context, data }): Promise<CertificateTemplate> => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);

    const { data: saved, error } = await context.supabase
      .from("certificate_templates")
      .insert({ name: data.name, fields: data.fields })
      .select("id")
      .single();

    if (error?.code === "23505") {
      throw new Error("A template already uses this name. Choose a different name.");
    }
    if (error || !saved) throw new Error("Could not save the template. Try again.");
    return { id: saved.id, ...data };
  });
