import { z } from "zod";

export const holderSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  organization: z.string().trim().max(160).optional().or(z.literal("")),
  photoUrl: z.string().url().max(500).optional().or(z.literal("")),
  holderType: z.string().trim().min(1).max(60),
  status: z.enum(["active", "inactive"]),
});
export type HolderInput = z.infer<typeof holderSchema>;

export const certificateSchema = z.object({
  id: z.string().uuid().optional(),
  holderId: z.string().uuid(),
  title: z.string().trim().min(3).max(160),
  certType: z.string().trim().min(2).max(60),
  program: z.string().trim().max(160).optional().or(z.literal("")),
  internshipPeriod: z.string().trim().max(160).optional().or(z.literal("")),
  description: z.string().trim().max(1200).optional().or(z.literal("")),
  organization: z.string().trim().max(160).optional().or(z.literal("")),
  issuedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiresAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  status: z.enum(["valid", "revoked"]),
});
export type CertificateInput = z.infer<typeof certificateSchema>;

export const idSchema = z.object({ id: z.string().uuid() });

export const revokeSchema = z.object({
  id: z.string().uuid(),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const listSchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.string().trim().max(40).optional(),
  page: z.number().int().min(1).max(500).default(1),
  pageSize: z.number().int().min(5).max(100).default(10),
});
export type ListInput = z.infer<typeof listSchema>;

export const statusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["active", "inactive"]),
});

export const enquiryFeeSchema = z.object({
  id: z.string().uuid(),
  mode: z.enum(["course_default", "global", "custom", "clear"]).default("custom"),
  feeAmount: z.number().min(0).max(1000000).optional(),
  upiId: z.string().trim().max(120).optional().or(z.literal("")),
  customQrUrl: z.string().trim().max(350000).optional().or(z.literal("")),
  paymentNote: z.string().trim().max(160).optional().or(z.literal("")),
});

export const verifyPaymentSchema = z.object({
  id: z.string().uuid(),
  approved: z.boolean(),
  reason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const adminEnquiryMessageSchema = z.object({
  id: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

export const issueEnquiryCertificateSchema = certificateSchema
  .omit({ holderId: true, status: true })
  .extend({
    id: z.string().uuid(),
    issuedAt: certificateSchema.shape.issuedAt.optional(),
    photoPath: z.string().max(150).nullish(),
    expectedCertificateId: z.string().uuid().nullish(),
    siteOrigin: z.string().trim().max(255).optional(),
  })
  .refine((data) => !data.expiresAt || data.expiresAt >= (data.issuedAt || new Date().toISOString().slice(0, 10)), {
    message: "Expiry date must be on or after the issue date.",
    path: ["expiresAt"],
  });

export const attachEnquiryCertificateSchema = z.object({
  id: z.string().uuid(),
  certificateId: z.string().uuid(),
  siteOrigin: z.string().trim().max(255).optional().or(z.literal("")),
});

export const searchManualCertificatesSchema = z.object({
  search: z.string().trim().max(120).optional().or(z.literal("")),
  limit: z.number().int().min(1).max(200).default(80),
});

export const enquiryStageSchema = z.object({
  id: z.string().uuid(),
  status: z.enum([
    "submitted",
    "in_review",
    "payment_pending",
    "verified",
    "training",
    "completed",
  ]),
});
