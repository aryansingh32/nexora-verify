import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { format } from "date-fns";
import QRCode from "qrcode";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  IndianRupee,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuthSession } from "@/hooks/useAuthSession";
import { COMPANY } from "@/lib/company";
import {
  getSuggestedEmailCorrection,
  validateDoubleVerifiedEmail,
} from "@/lib/email-validation";
import {
  getMyEnquiries,
  sendUserEnquiryMessage,
  submitEnquiryUtr,
  updateCertificateEmail,
  type ClientEnquiryRecord,
} from "@/lib/enquiries.functions";
import {
  TONE_BADGE_CLASSES,
  buildUpiPaymentUri,
  formatInr,
  getEnquiryStatusMeta,
  getPaymentStatusMeta,
  isValidUtr,
  sanitizeUtrInput,
} from "@/lib/enquiry-status";

const searchSchema = z.object({
  id: z.string().optional(),
});

export const Route = createFileRoute("/my-enquiries")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: `My Enquiries | ${COMPANY.shortName}` },
      {
        name: "description",
        content:
          "Track enquiry status, message Nexora advisors, complete fee payments with UTR verification, and access issued certificates.",
      },
    ],
  }),
  component: MyEnquiriesPage,
});

const LIFECYCLE_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "review", label: "Advisor Review" },
  { key: "payment", label: "Payment & UTR" },
  { key: "training", label: "Training" },
  { key: "completed", label: "Certification" },
] as const;

function resolveStepIndex(enquiry: ClientEnquiryRecord): number {
  if (enquiry.certificate || enquiry.status === "completed") return 4;
  if (
    enquiry.status === "training" ||
    enquiry.status === "verified" ||
    enquiry.payment_status === "verified"
  ) {
    return 3;
  }
  if (
    enquiry.payment_status === "pending" ||
    enquiry.payment_status === "utr_submitted" ||
    enquiry.payment_status === "failed" ||
    enquiry.status === "payment_pending" ||
    enquiry.status === "payment_submitted" ||
    enquiry.status === "payment_failed"
  ) {
    return 2;
  }
  if (enquiry.status === "in_review" || enquiry.messages.length > 0) return 1;
  return 0;
}

function MyEnquiriesPage() {
  const search = useSearch({ from: "/my-enquiries" });
  const { user, loading: authLoading } = useAuthSession();

  const [enquiries, setEnquiries] = useState<ClientEnquiryRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(search.id ?? null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(Boolean(search.id));
  const [loadingData, setLoadingData] = useState(false);
  const [schemaReady, setSchemaReady] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadEnquiries = useCallback(async (silent = false) => {
    if (!silent) setLoadingData(true);
    setLoadError(null);
    try {
      const res = await getMyEnquiries();
      setSchemaReady(res.schemaReady);
      setEnquiries(res.enquiries);
      setSelectedId((prev) => {
        if (prev && res.enquiries.some((item) => item.id === prev)) return prev;
        if (search.id && res.enquiries.some((item) => item.id === search.id)) return search.id;
        return res.enquiries[0]?.id ?? null;
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load your enquiries.");
    } finally {
      if (!silent) setLoadingData(false);
    }
  }, [search.id]);

  useEffect(() => {
    if (!authLoading && user) {
      loadEnquiries(false);
    }
  }, [authLoading, loadEnquiries, user]);

  // Background refresh every 12s while the portal tab is active
  useEffect(() => {
    if (!user) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadEnquiries(true);
      }
    }, 12000);
    return () => window.clearInterval(id);
  }, [loadEnquiries, user]);

  const activeEnquiry = useMemo(
    () => enquiries.find((item) => item.id === selectedId) ?? enquiries[0] ?? null,
    [enquiries, selectedId],
  );

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1 bg-[var(--surface)] py-8 sm:py-12">
        <div className="container-page">
          {authLoading ? (
            <div className="space-y-4">
              <div className="h-9 w-56 animate-pulse rounded-lg bg-slate-200" />
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="h-80 animate-pulse rounded-2xl bg-white lg:col-span-4" />
                <div className="h-[520px] animate-pulse rounded-2xl bg-white lg:col-span-8" />
              </div>
            </div>
          ) : !user ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-8 text-center shadow-xs sm:p-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Lock className="h-5 w-5" />
              </div>
              <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Client Enquiry Workspace
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Sign in with your client account to view enquiry updates, chat directly with our team, scan fee payment QR codes, submit UTR references, and verify your certificate delivery email.
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" className="min-h-[44px] rounded-full px-7 font-semibold">
                  <Link to="/login" search={{ redirect: "/my-enquiries" }}>
                    Sign In to Continue
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="min-h-[44px] rounded-full px-7 font-semibold"
                >
                  <Link to="/contact">Submit a New Enquiry</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    My Enquiries
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Signed in as <span className="font-medium text-foreground">{user.email}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => loadEnquiries(false)}
                    disabled={loadingData}
                    className="min-h-[44px] rounded-full px-4"
                  >
                    <RefreshCw className={`mr-2 h-4 w-4 ${loadingData ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                  <Button asChild className="min-h-[44px] rounded-full px-5 font-semibold">
                    <Link to="/contact">
                      <Plus className="mr-1.5 h-4 w-4" />
                      New Enquiry
                    </Link>
                  </Button>
                </div>
              </div>

              {!schemaReady && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900"
                >
                  <p className="font-semibold">Database upgrade required for My Enquiries</p>
                  <p className="mt-1 text-amber-800">
                    The latest client portal SQL migration (<code className="font-mono">20261217234000_user_enquiries_chat_payment.sql</code>) has not been applied on this database yet.
                  </p>
                </div>
              )}

              {loadError && (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm font-medium text-destructive"
                >
                  {loadError}
                </div>
              )}

              {loadingData && enquiries.length === 0 ? (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="h-72 animate-pulse rounded-2xl bg-card lg:col-span-4" />
                  <div className="h-[460px] animate-pulse rounded-2xl bg-card lg:col-span-8" />
                </div>
              ) : enquiries.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-8 text-center sm:p-12">
                  <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground" />
                  <h2 className="mt-4 font-display text-xl font-semibold text-foreground">
                    No enquiries linked to this account yet
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    Once you submit a project, advisory, or startup support enquiry while signed in, status tracking, payment QR codes, and live advisor chat appear here.
                  </p>
                  <Button asChild size="lg" className="mt-6 min-h-[44px] rounded-full px-7 font-semibold">
                    <Link to="/contact">Submit Your First Enquiry</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid items-start gap-6 lg:grid-cols-12">
                  {/* Left: Enquiry selector */}
                  <aside
                    className={`rounded-2xl border border-border bg-card lg:col-span-4 ${
                      mobileDetailOpen ? "hidden lg:block" : "block"
                    }`}
                  >
                    <div className="border-b border-border px-5 py-3.5">
                      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Your Submissions ({enquiries.length})
                      </p>
                    </div>
                    <ul className="divide-y divide-border">
                      {enquiries.map((item) => {
                        const meta = getEnquiryStatusMeta(item.status);
                        const selected = activeEnquiry?.id === item.id;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(item.id);
                                setMobileDetailOpen(true);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className={`flex w-full flex-col gap-2 px-5 py-4 text-left transition-colors ${
                                selected
                                  ? "bg-primary/5 ring-1 ring-inset ring-primary/25"
                                  : "hover:bg-muted/50"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="line-clamp-1 font-display text-sm font-semibold text-foreground">
                                  {item.service || "General Enquiry"}
                                </span>
                                <span
                                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE_BADGE_CLASSES[meta.tone]}`}
                                >
                                  {meta.label}
                                </span>
                              </div>
                              <p className="line-clamp-2 text-xs text-muted-foreground">
                                {item.message}
                              </p>
                              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span>{format(new Date(item.created_at), "dd MMM yyyy")}</span>
                                <span className="font-mono">
                                  {item.fee_amount && item.fee_amount > 0
                                    ? formatInr(item.fee_amount)
                                    : `${item.messages.length} msg`}
                                </span>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </aside>

                  {/* Right: Active enquiry detail workspace */}
                  {activeEnquiry && (
                    <section
                      className={`space-y-6 lg:col-span-8 ${
                        mobileDetailOpen ? "block" : "hidden lg:block"
                      }`}
                    >
                      <div className="lg:hidden">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setMobileDetailOpen(false)}
                          className="min-h-[44px] rounded-full px-4"
                        >
                          <ArrowLeft className="mr-2 h-4 w-4" />
                          All Enquiries
                        </Button>
                      </div>

                      <ActiveEnquiryDetail
                        key={activeEnquiry.id}
                        enquiry={activeEnquiry}
                        onUpdated={() => loadEnquiries(true)}
                      />
                    </section>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function ActiveEnquiryDetail({
  enquiry,
  onUpdated,
}: {
  enquiry: ClientEnquiryRecord;
  onUpdated: () => Promise<void> | void;
}) {
  const statusMeta = getEnquiryStatusMeta(enquiry.status);
  const paymentMeta = getPaymentStatusMeta(enquiry.payment_status);
  const activeStep = resolveStepIndex(enquiry);

  // Payment QR + UTR state
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [utrInput, setUtrInput] = useState<string>(enquiry.utr_number ?? "");
  const [submittingUtr, setSubmittingUtr] = useState(false);

  // Double-verified certificate email state
  const initialEmail = enquiry.certificate_email || enquiry.email;
  const [certEmail, setCertEmail] = useState<string>(initialEmail);
  const [certEmailConfirm, setCertEmailConfirm] = useState<string>(
    enquiry.certificate_email_verified ? initialEmail : "",
  );
  const [savingEmail, setSavingEmail] = useState(false);

  // Support chat state
  const [chatText, setChatText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const hasCustomQr = Boolean(enquiry.custom_qr_url);
  const hasFee = Boolean(enquiry.fee_amount && enquiry.fee_amount > 0);
  const hasPayment = Boolean(hasCustomQr || (hasFee && enquiry.upi_id));

  const upiUri = useMemo(() => {
    if (!enquiry.upi_id) return "";
    if (enquiry.fee_amount && enquiry.fee_amount > 0) {
      return buildUpiPaymentUri({
        upiId: enquiry.upi_id,
        amount: enquiry.fee_amount,
        note: enquiry.payment_note || enquiry.service,
        referenceId: enquiry.id,
      });
    }
    return `upi://pay?pa=${encodeURIComponent(enquiry.upi_id.trim())}&pn=${encodeURIComponent("Nexora Digital Solutions")}&cu=INR`;
  }, [enquiry.fee_amount, enquiry.id, enquiry.payment_note, enquiry.service, enquiry.upi_id]);

  useEffect(() => {
    let mounted = true;
    if (hasCustomQr || !upiUri) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {
        if (mounted) setQrDataUrl("");
      });
    return () => {
      mounted = false;
    };
  }, [upiUri]);

  useEffect(() => {
    setUtrInput(enquiry.utr_number ?? "");
  }, [enquiry.id, enquiry.utr_number]);

  useEffect(() => {
    const emailVal = enquiry.certificate_email || enquiry.email;
    setCertEmail(emailVal);
    setCertEmailConfirm(enquiry.certificate_email_verified ? emailVal : "");
  }, [enquiry.certificate_email, enquiry.certificate_email_verified, enquiry.email, enquiry.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [enquiry.messages.length]);

  const emailSuggestion = useMemo(() => getSuggestedEmailCorrection(certEmail), [certEmail]);

  async function handleCopy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Copy failed");
    }
  }

  async function handleUtrSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = sanitizeUtrInput(utrInput);
    if (!isValidUtr(cleaned)) {
      toast.error("Enter a valid UTR reference (6-32 alphanumeric characters).");
      return;
    }
    setSubmittingUtr(true);
    try {
      await submitEnquiryUtr({ data: { enquiryId: enquiry.id, utrNumber: cleaned } });
      toast.success("UTR submitted for admin verification.");
      await onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit UTR.");
    } finally {
      setSubmittingUtr(false);
    }
  }

  async function handleVerifyCertEmail(e: React.FormEvent) {
    e.preventDefault();
    const check = validateDoubleVerifiedEmail(certEmail, certEmailConfirm);
    if (!check.ok) {
      toast.error(check.error || "Please verify your email entries.");
      return;
    }
    setSavingEmail(true);
    try {
      await updateCertificateEmail({
        data: {
          enquiryId: enquiry.id,
          email: certEmail,
          confirmEmail: certEmailConfirm,
        },
      });
      toast.success("Certificate delivery email double-verified and saved.");
      await onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save email.");
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const body = chatText.trim();
    if (!body) return;
    setSendingMsg(true);
    try {
      await sendUserEnquiryMessage({ data: { enquiryId: enquiry.id, body } });
      setChatText("");
      await onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSendingMsg(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Overview & Status Progress */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              {enquiry.service || "General Enquiry"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{statusMeta.description}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${TONE_BADGE_CLASSES[statusMeta.tone]}`}
          >
            {statusMeta.label}
          </span>
        </div>

        {/* 5-step milestone rail: Submitted -> Review -> Payment -> Training -> Certification */}
        <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {LIFECYCLE_STEPS.map((step, index) => {
            const reached = index <= activeStep;
            const current = index === activeStep;
            const isLast = index === LIFECYCLE_STEPS.length - 1;
            return (
              <li
                key={step.key}
                className={`rounded-xl border px-3.5 py-3 transition-colors ${
                  isLast ? "col-span-2 sm:col-span-1" : ""
                } ${
                  current
                    ? "border-primary bg-primary/5"
                    : reached
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-border bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] ${
                      current
                        ? "bg-primary text-primary-foreground"
                        : reached
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className={reached ? "text-foreground" : "text-muted-foreground"}>
                    {step.label}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>

        <dl className="mt-6 grid gap-4 border-t border-border pt-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Submitted</dt>
            <dd className="mt-0.5 font-medium text-foreground">
              {format(new Date(enquiry.created_at), "dd MMM yyyy, hh:mm a")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Organization / Startup</dt>
            <dd className="mt-0.5 font-medium text-foreground">{enquiry.company || "Individual"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Budget / Scope</dt>
            <dd className="mt-0.5 font-medium text-foreground">{enquiry.budget || "Open / To Discuss"}</dd>
          </div>
        </dl>

        <div className="mt-4 rounded-xl bg-muted/50 px-4 py-3 text-sm leading-relaxed text-foreground">
          {enquiry.message}
        </div>
      </div>

      {/* 2. Fee Payment QR & UTR Verification */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-primary" />
            <h3 className="font-display text-lg font-bold text-foreground">
              Service Fee & Payment Verification
            </h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
          >
            {paymentMeta.label}
          </span>
        </div>

        {!hasPayment ? (
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            No payment fee has been requested for this enquiry yet. If your selected training, startup mentorship, or engineering milestone carries a fee, our admin team will enable the UPI payment QR code right here.
          </p>
        ) : enquiry.payment_status === "verified" ? (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">Payment Verified</p>
                <p className="mt-0.5 text-emerald-800">
                  Amount: <strong className="font-mono">{formatInr(enquiry.fee_amount)}</strong> · UTR:{" "}
                  <strong className="font-mono">{enquiry.utr_number}</strong>
                </p>
              </div>
            </div>
            {enquiry.payment_verified_at && (
              <span className="font-mono text-xs text-emerald-800">
                {format(new Date(enquiry.payment_verified_at), "dd MMM yyyy, hh:mm a")}
              </span>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {enquiry.payment_status === "failed" && enquiry.payment_failure_reason && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <p className="font-semibold">Payment verification failed</p>
                  <p className="mt-0.5">{enquiry.payment_failure_reason}</p>
                </div>
              </div>
            )}

            {enquiry.payment_status === "utr_submitted" && (
              <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <p className="font-semibold">
                    UTR <span className="font-mono">{enquiry.utr_number}</span> submitted
                  </p>
                  <p className="mt-0.5 text-blue-800">
                    Our finance verification desk is checking this reference. You can update the UTR below if needed before approval.
                  </p>
                </div>
              </div>
            )}

            <div className="grid items-center gap-6 rounded-xl border border-border bg-[var(--surface)] p-4 sm:grid-cols-[200px_1fr] sm:p-5">
              <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-white p-3">
                {enquiry.custom_qr_url ? (
                  <img
                    src={enquiry.custom_qr_url}
                    alt={`Payment QR code for ${enquiry.service || "this enquiry"}`}
                    width={176}
                    height={176}
                    className="h-44 w-44 object-contain"
                  />
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`UPI payment QR code for ${formatInr(enquiry.fee_amount)}`}
                    width={176}
                    height={176}
                    className="h-44 w-44 object-contain"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center text-xs text-muted-foreground">
                    Generating QR...
                  </div>
                )}
                <span className="mt-2 font-mono text-[11px] font-medium text-muted-foreground">
                  Scan with any UPI app
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Payable Amount</p>
                  {hasFee ? (
                    <p className="mt-0.5 flex items-center gap-1 font-display text-2xl font-bold tabular-nums text-foreground">
                      <IndianRupee className="h-5 w-5 text-primary" />
                      {Number(enquiry.fee_amount).toLocaleString("en-IN")}
                    </p>
                  ) : (
                    <p className="mt-0.5 font-display text-lg font-bold text-foreground">
                      Scan Custom QR to Pay
                    </p>
                  )}
                  {enquiry.payment_note && (
                    <p className="mt-1 text-sm text-muted-foreground">{enquiry.payment_note}</p>
                  )}
                </div>

                {(enquiry.upi_id || upiUri) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {enquiry.upi_id && (
                      <>
                        <div className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-sm">
                          <span className="text-xs text-muted-foreground">UPI ID:</span>
                          <code className="font-mono font-semibold text-foreground">{enquiry.upi_id}</code>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleCopy(enquiry.upi_id || "", "UPI ID")}
                          className="min-h-[40px] rounded-lg px-3 text-xs font-semibold"
                        >
                          <Copy className="mr-1.5 h-3.5 w-3.5" />
                          Copy UPI ID
                        </Button>
                      </>
                    )}
                    {upiUri && (
                      <Button
                        asChild
                        variant="outline"
                        className="min-h-[40px] rounded-lg px-3 text-xs font-semibold sm:hidden"
                      >
                        <a href={upiUri}>
                          <Smartphone className="mr-1.5 h-3.5 w-3.5" />
                          Open UPI App
                        </a>
                      </Button>
                    )}
                  </div>
                )}

                <form onSubmit={handleUtrSubmit} className="space-y-2 border-t border-border pt-4">
                  <Label htmlFor="utr-number" className="text-sm font-semibold">
                    Enter 12-Digit UTR / Transaction Reference Number
                  </Label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <Input
                      id="utr-number"
                      value={utrInput}
                      onChange={(e) => setUtrInput(sanitizeUtrInput(e.target.value))}
                      placeholder="e.g. 429812345678"
                      maxLength={32}
                      required
                      className="h-11 bg-white font-mono uppercase tracking-wider"
                    />
                    <Button
                      type="submit"
                      disabled={submittingUtr}
                      className="min-h-[44px] shrink-0 rounded-xl px-5 font-semibold"
                    >
                      {submittingUtr
                        ? "Submitting..."
                        : enquiry.payment_status === "utr_submitted"
                          ? "Update UTR"
                          : "Submit UTR"}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Double-Verified Certificate Delivery Email & Issued Credential */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Mail className="h-5 w-5 text-primary" />
            <h3 className="font-display text-lg font-bold text-foreground">
              Certificate Delivery Email & Credential
            </h3>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              enquiry.certificate_email_verified
                ? TONE_BADGE_CLASSES.success
                : TONE_BADGE_CLASSES.warning
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {enquiry.certificate_email_verified ? "Double-Verified" : "Verify Email Twice"}
          </span>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">
          Enter your preferred email address twice below so we double-verify spelling before sending your certificate.
        </p>

        <form onSubmit={handleVerifyCertEmail} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cert-email-primary">Certificate Email</Label>
            <Input
              id="cert-email-primary"
              type="email"
              required
              value={certEmail}
              onChange={(e) => setCertEmail(e.target.value)}
              placeholder="name@domain.com"
              className="h-11"
            />
            {emailSuggestion && (
              <p className="text-xs font-medium text-amber-700">
                Did you mean{" "}
                <button
                  type="button"
                  onClick={() => setCertEmail(emailSuggestion)}
                  className="underline"
                >
                  {emailSuggestion}
                </button>
                ?
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cert-email-confirm">Re-enter Email to Verify</Label>
            <Input
              id="cert-email-confirm"
              type="email"
              required
              value={certEmailConfirm}
              onChange={(e) => setCertEmailConfirm(e.target.value)}
              onPaste={(e) => {
                e.preventDefault();
                toast.info("Type your email again manually to avoid copying a typo.");
              }}
              placeholder="Re-type exact email address"
              className="h-11"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <p className="text-xs text-muted-foreground">
              Active delivery address:{" "}
              <span className="font-mono font-semibold text-foreground">
                {enquiry.certificate_email || enquiry.email}
              </span>
            </p>
            <Button
              type="submit"
              variant={enquiry.certificate_email_verified ? "outline" : "default"}
              disabled={savingEmail}
              className="min-h-[44px] rounded-full px-5 font-semibold"
            >
              {savingEmail ? "Verifying..." : "Double-Verify & Save Email"}
            </Button>
          </div>
        </form>

        {enquiry.certificate && (
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-foreground">
                  {enquiry.certificate.title}
                </p>
                <p className="mt-0.5 font-mono text-xs text-emerald-900">
                  {enquiry.certificate.certificate_number} · Issued {enquiry.certificate.issued_at}
                </p>
                <p className="mt-1 text-xs text-emerald-800">
                  {enquiry.certificate_sent_at
                    ? `Dispatched to ${enquiry.certificate_email || enquiry.email} on ${format(new Date(enquiry.certificate_sent_at), "dd MMM yyyy")}`
                    : `Ready for ${enquiry.certificate_email || enquiry.email}`}
                </p>
              </div>
            </div>
            <Button asChild className="min-h-[44px] shrink-0 rounded-full px-5 font-semibold">
              <a
                href={`/verify/${enquiry.certificate.verification_token}`}
                target="_blank"
                rel="noreferrer"
              >
                Open Certificate
                <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </Button>
          </div>
        )}
      </div>

      {/* 4. Direct Support Chat with Admin */}
      <div className="rounded-2xl border border-border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="h-5 w-5 text-primary" />
            <div>
              <h3 className="font-display text-lg font-bold text-foreground">
                Advisor & Support Chat
              </h3>
              <p className="text-xs text-muted-foreground">
                Direct line to Nexora administrators for scope, payment, and certificate queries.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {enquiry.messages.length} messages
          </span>
        </div>

        <div className="max-h-96 space-y-3 overflow-y-auto bg-[var(--surface)] px-5 py-5 sm:px-6">
          {enquiry.messages.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No messages yet. Ask a question below and an administrator will respond inside this thread.
            </p>
          ) : (
            enquiry.messages.map((msg) => {
              const isUser = msg.sender_role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                      isUser
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-white text-foreground shadow-2xs"
                    }`}
                  >
                    <p
                      className={`mb-1 text-[11px] font-semibold ${
                        isUser ? "text-primary-foreground/85" : "text-primary"
                      }`}
                    >
                      {isUser ? "You" : msg.sender_name}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                  </div>
                  <span className="mt-1 px-1 font-mono text-[10px] text-muted-foreground">
                    {format(new Date(msg.created_at), "dd MMM, hh:mm a")}
                  </span>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSendMessage} className="border-t border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Textarea
              rows={2}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Write a message to Nexora support..."
              className="min-h-[44px] flex-1 resize-y"
            />
            <Button
              type="submit"
              disabled={sendingMsg || !chatText.trim()}
              className="min-h-[44px] shrink-0 rounded-xl px-5 font-semibold"
            >
              <Send className="mr-2 h-4 w-4" />
              {sendingMsg ? "Sending..." : "Send"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
