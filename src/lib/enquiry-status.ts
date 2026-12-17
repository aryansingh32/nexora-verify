export type EnquiryStatusKey =
  | "submitted"
  | "in_review"
  | "payment_pending"
  | "payment_submitted"
  | "verified"
  | "payment_failed"
  | "training"
  | "completed";

export type PaymentStatusKey = "none" | "pending" | "utr_submitted" | "verified" | "failed";

export interface StatusPresentation {
  label: string;
  description: string;
  tone: "neutral" | "info" | "warning" | "success" | "danger";
}

export const ENQUIRY_STATUS_META: Record<EnquiryStatusKey, StatusPresentation> = {
  submitted: {
    label: "Submitted",
    description: "Enquiry received. Our team is reviewing your brief.",
    tone: "neutral",
  },
  in_review: {
    label: "In Review",
    description: "An advisor is actively reviewing your requirements.",
    tone: "info",
  },
  payment_pending: {
    label: "Payment Required",
    description: "Fee configured. Scan the QR code below and submit your UTR reference.",
    tone: "warning",
  },
  payment_submitted: {
    label: "UTR Under Verification",
    description: "Your UTR has been submitted and is awaiting admin verification.",
    tone: "info",
  },
  verified: {
    label: "Payment Verified",
    description: "Payment confirmed. You will move into Training before Certification — verify your email below.",
    tone: "success",
  },
  payment_failed: {
    label: "Verification Failed",
    description: "Your last UTR could not be verified. Check the reason and resubmit.",
    tone: "danger",
  },
  training: {
    label: "Training in Progress",
    description: "Training and mentoring sessions are underway. Verify your certificate email below.",
    tone: "info",
  },
  completed: {
    label: "Certification Issued",
    description: "Your official Nexora credential has been issued.",
    tone: "success",
  },
};

export const PAYMENT_STATUS_META: Record<PaymentStatusKey, { label: string; tone: StatusPresentation["tone"] }> = {
  none: { label: "No Fee Set", tone: "neutral" },
  pending: { label: "Awaiting Payment", tone: "warning" },
  utr_submitted: { label: "UTR Submitted", tone: "info" },
  verified: { label: "Verified", tone: "success" },
  failed: { label: "Failed — Retry Needed", tone: "danger" },
};

export function getEnquiryStatusMeta(status?: string | null): StatusPresentation {
  if (status && status in ENQUIRY_STATUS_META) {
    return ENQUIRY_STATUS_META[status as EnquiryStatusKey];
  }
  return ENQUIRY_STATUS_META.submitted;
}

export function getPaymentStatusMeta(status?: string | null) {
  if (status && status in PAYMENT_STATUS_META) {
    return PAYMENT_STATUS_META[status as PaymentStatusKey];
  }
  return PAYMENT_STATUS_META.none;
}

export function sanitizeUtrInput(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function isValidUtr(value: string): boolean {
  const cleaned = sanitizeUtrInput(value);
  return cleaned.length >= 6 && cleaned.length <= 32;
}

export function formatInr(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(Number(amount))) return "Not set";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName?: string;
  amount: number;
  note?: string | null;
  referenceId?: string;
}): string {
  const q = new URLSearchParams();
  q.set("pa", params.upiId.trim());
  q.set("pn", params.payeeName?.trim() || "Nexora Digital Solutions");
  q.set("am", Number(params.amount).toFixed(2));
  q.set("cu", "INR");
  if (params.note?.trim()) {
    q.set("tn", params.note.trim().slice(0, 60));
  } else if (params.referenceId) {
    q.set("tn", `Nexora Enquiry ${params.referenceId.slice(0, 8).toUpperCase()}`);
  }
  return `upi://pay?${q.toString()}`;
}

export const TONE_BADGE_CLASSES: Record<StatusPresentation["tone"], string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  danger: "bg-red-50 text-red-700 border-red-200",
};
