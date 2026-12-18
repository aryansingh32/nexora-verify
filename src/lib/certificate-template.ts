import { z } from "zod";
import { certificateSchema, type CertificateInput } from "./admin.schemas";

export type CertificateFieldsValue = Omit<CertificateInput, "id" | "holderId" | "status">;

const templateFieldsSchema = certificateSchema
  .pick({
    title: true,
    certType: true,
    program: true,
    internshipPeriod: true,
    organization: true,
    description: true,
    issuedAt: true,
    expiresAt: true,
  })
  .extend({
    title: z
      .string()
      .trim()
      .min(3, "Enter a certificate title with at least 3 characters.")
      .max(160),
    issuedAt: z.string().date("Enter a valid issue date.").optional(),
    expiresAt: z.string().date("Enter a valid expiry date.").or(z.literal("")).optional(),
  })
  .refine(
    (fields) => !fields.expiresAt || (fields.issuedAt && fields.expiresAt >= fields.issuedAt),
    {
      message: "Expiry date must be on or after the issue date.",
      path: ["expiresAt"],
    },
  );

export const certificateTemplateInputSchema = z.object({
  name: z.string().trim().min(2, "Enter a template name with at least 2 characters.").max(80),
  fields: templateFieldsSchema,
});

export type CertificateTemplateInput = z.infer<typeof certificateTemplateInputSchema>;
export type CertificateTemplate = CertificateTemplateInput & { id: string };

export function captureCertificateTemplate(
  name: string,
  value: CertificateFieldsValue,
  reuseDates: boolean,
): CertificateTemplateInput {
  return {
    name,
    fields: {
      title: value.title,
      certType: value.certType,
      program: value.program ?? "",
      internshipPeriod: value.internshipPeriod ?? "",
      organization: value.organization ?? "",
      description: value.description ?? "",
      ...(reuseDates ? { issuedAt: value.issuedAt, expiresAt: value.expiresAt ?? "" } : {}),
    },
  };
}

export function applyCertificateTemplate<T extends CertificateFieldsValue>(
  value: T,
  template: CertificateTemplate,
): T {
  const { issuedAt, expiresAt, ...details } = template.fields;
  return {
    ...value,
    ...details,
    ...(issuedAt ? { issuedAt, expiresAt: expiresAt ?? "" } : {}),
  };
}
