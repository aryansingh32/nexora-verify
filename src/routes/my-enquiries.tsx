import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { format } from "date-fns";
import QRCode from "qrcode";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Camera,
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
import { EnquiryPhotoPreview } from "@/components/EnquiryPhotoPreview";
import {
  CERTIFICATE_PHOTO_MAX_BYTES,
  CERTIFICATE_PHOTO_TYPES,
  compressCertificatePhoto,
} from "@/lib/enquiry-photo";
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
  uploadEnquiryCertificatePhoto,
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
          "Track enquiries, pay fees, upload a certificate photo, and access issued certificates.",
      },
    ],
  }),
  component: MyEnquiriesPage,
});

const LIFECYCLE_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "review", label: "Review" },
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
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuthSession();

  const [enquiries, setEnquiries] = useState<ClientEnquiryRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(search.id ?? null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(Boolean(search.id));
  const [loadingData, setLoadingData] = useState(false);
  const [schemaReady, setSchemaReady] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadEnquiries = useCallback(
    async (silent = false) => {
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
    },
    [search.id],
  );

  useEffect(() => {
    if (!authLoading && user) {
      loadEnquiries(false);
    }
  }, [authLoading, loadEnquiries, user]);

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

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login", search: { redirect: "/my-enquiries" } });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1 bg-[var(--surface)] py-8 sm:py-10">
        <div className="container-page">
          {authLoading ? (
            <div className="space-y-4">
              <div className="h-9 w-56 animate-pulse rounded-lg bg-slate-200" />
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="h-72 animate-pulse rounded-xl border border-border bg-card lg:col-span-4" />
                <div className="h-[520px] animate-pulse rounded-xl border border-border bg-card lg:col-span-8" />
              </div>
            </div>
          ) : !user ? (
            <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center sm:p-10">
              <Lock className="mx-auto h-6 w-6 text-primary" aria-hidden="true" />
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
                Client Enquiry Workspace
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                Sign in with your email and password to track your enquiries, pay program fees, and upload a certificate photo after payment.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
                <Button asChild className="h-11 rounded-lg px-6 font-semibold">
                  <Link to="/login" search={{ redirect: "/my-enquiries" }}>
                    Sign In
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-11 rounded-lg px-6 font-semibold">
                  <Link to="/startup-guide">Apply for Startup Guide</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Architectural Operate Header Bar */}
              <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    My Enquiries
                  </h1>
                  <p className="mt-1 break-all text-sm text-muted-foreground">
                    Signed in as <span className="font-medium text-foreground">{user.email}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => loadEnquiries(false)}
                    disabled={loadingData}
                    className="h-10 rounded-lg px-3.5"
                  >
                    <RefreshCw className={`mr-1.5 h-4 w-4 ${loadingData ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSignOut}
                    className="h-10 rounded-lg px-3.5 text-muted-foreground hover:text-foreground"
                  >
                    Sign out
                  </Button>
                  <Button asChild className="h-10 rounded-lg px-4 font-semibold">
                    <Link to="/startup-guide">
                      <Plus className="mr-1.5 h-4 w-4" />
                      New Enrollment
                    </Link>
                  </Button>
                </div>
              </div>

              {!schemaReady && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                  Database migration pending. Please try refreshing again in a moment.
                </div>
              )}

              {loadError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
                >
                  {loadError}
                </div>
              )}

              {loadingData && enquiries.length === 0 ? (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="h-72 animate-pulse rounded-xl border border-border bg-card lg:col-span-4" />
                  <div className="h-[460px] animate-pulse rounded-xl border border-border bg-card lg:col-span-8" />
                </div>
              ) : enquiries.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-8 text-center sm:p-12">
                  <MessageSquare className="mx-auto h-9 w-9 text-muted-foreground" />
                  <h2 className="mt-4 text-xl font-semibold text-foreground">
                    No enquiries linked to this account
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    Register for the Startup &amp; Entrepreneurial Guide or submit a Training enquiry to manage payments, advisor messages, and certificates here.
                  </p>
                  <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
                    <Button asChild className="h-11 rounded-lg px-6 font-semibold">
                      <Link to="/startup-guide">Apply for Startup Guide</Link>
                    </Button>
                    <Button asChild variant="outline" className="h-11 rounded-lg px-6 font-semibold">
                      <Link to="/contact" search={{ type: "training" }}>
                        Open Contact Form
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid items-start gap-6 lg:grid-cols-12">
                  {/* Left Inbox List */}
                  <aside
                    className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card lg:col-span-4 ${
                      mobileDetailOpen ? "hidden lg:block" : "block"
                    }`}
                  >
                    <div className="border-b border-border bg-[var(--surface)] px-4 py-3">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Submissions ({enquiries.length})
                      </span>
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
                              className={`flex w-full flex-col gap-1.5 px-4 py-3.5 text-left transition-colors ${
                                selected
                                  ? "bg-primary/[0.06]"
                                  : "hover:bg-[var(--surface)]"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="line-clamp-1 text-sm font-semibold text-foreground">
                                  {item.course_name
                                    ? `${item.course_name}${item.branch_name ? ` · ${item.branch_name}` : ""}`
                                    : item.service || "General Enquiry"}
                                </span>
                                <span
                                  className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TONE_BADGE_CLASSES[meta.tone]}`}
                                >
                                  {meta.label}
                                </span>
                              </div>
                              <p className="line-clamp-1 text-xs text-muted-foreground">
                                {item.service || "Advisory"}
                              </p>
                              <div className="flex items-center justify-between pt-0.5 font-mono text-[11px] text-muted-foreground">
                                <span>{format(new Date(item.created_at), "dd MMM yyyy")}</span>
                                <span>{item.messages.length} msg</span>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </aside>

                  {/* Right Detail Workspace */}
                  {activeEnquiry && (
                    <section
                      className={`min-w-0 space-y-5 lg:col-span-8 ${
                        mobileDetailOpen ? "block" : "hidden lg:block"
                      }`}
                    >
                      <div className="lg:hidden">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setMobileDetailOpen(false)}
                          className="h-10 rounded-lg px-3.5"
                        >
                          <ArrowLeft className="mr-1.5 h-4 w-4" />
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

  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [utrInput, setUtrInput] = useState<string>(enquiry.utr_number ?? "");
  const [submittingUtr, setSubmittingUtr] = useState(false);

  const initialEmail = enquiry.certificate_email || enquiry.email;
  const [certEmail, setCertEmail] = useState<string>(initialEmail);
  const [certEmailConfirm, setCertEmailConfirm] = useState<string>(
    enquiry.certificate_email_verified ? initialEmail : "",
  );
  const [savingEmail, setSavingEmail] = useState(false);

  const [chatText, setChatText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Payment is strictly locked until an admin qualifies the enquiry (payment_status !== "none").
  const isPaymentQualified = enquiry.payment_status !== "none";
  const isVerified = enquiry.payment_status === "verified";
  const hasCustomQr = Boolean(enquiry.custom_qr_url);
  const hasFee = Boolean(enquiry.fee_amount && enquiry.fee_amount > 0);
  const hasPayment =
    isPaymentQualified && Boolean(hasCustomQr || (hasFee && enquiry.upi_id));

  const upiUri = useMemo(() => {
    if (!isPaymentQualified || !enquiry.upi_id) return "";
    if (enquiry.fee_amount && enquiry.fee_amount > 0) {
      return buildUpiPaymentUri({
        upiId: enquiry.upi_id,
        amount: enquiry.fee_amount,
        note: enquiry.payment_note || enquiry.service,
        referenceId: enquiry.id,
      });
    }
    return `upi://pay?pa=${encodeURIComponent(enquiry.upi_id.trim())}&pn=${encodeURIComponent("Nexora Digital Solutions")}&cu=INR`;
  }, [
    enquiry.fee_amount,
    enquiry.id,
    enquiry.payment_note,
    enquiry.service,
    enquiry.upi_id,
    isPaymentQualified,
  ]);

  useEffect(() => {
    let mounted = true;
    if (!isPaymentQualified || hasCustomQr || !upiUri) {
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
  }, [hasCustomQr, isPaymentQualified, upiUri]);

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

  const [savingPhoto, setSavingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUploaded, setPhotoUploaded] = useState(false);

  async function handlePhotoUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photo) return;
    setPhotoError("");
    if (!CERTIFICATE_PHOTO_TYPES.includes(photo.type) || photo.size === 0 || photo.size > CERTIFICATE_PHOTO_MAX_BYTES) {
      setPhotoError("Choose a JPG or PNG image up to 5 MB.");
      return;
    }

    const form = event.currentTarget;
    const data = new FormData();
    data.set("enquiryId", enquiry.id);
    setSavingPhoto(true);
    try {
      data.set("photo", await compressCertificatePhoto(photo), "certificate-photo.jpg");
      await uploadEnquiryCertificatePhoto({ data });
      form.reset();
      setPhoto(null);
      setPhotoUploaded(true);
      toast.success("Certificate photo uploaded.");
      await onUpdated();
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not upload the photo. Try again.");
    } finally {
      setSavingPhoto(false);
    }
  }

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
      toast.success("UTR submitted for verification.");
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
      toast.error(check.error || "Please check your email entries.");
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
      toast.success("Certificate delivery email verified and saved.");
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
    <div className="space-y-5">
      {/* 1. Submission Overview & Status Rail */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground sm:text-xl">
              {enquiry.service || "General Enquiry"}
            </h2>
            {enquiry.course_name && (
              <p className="mt-1 text-sm font-medium text-foreground">
                {enquiry.course_name}
                {enquiry.branch_name ? ` — ${enquiry.branch_name}` : ""}
              </p>
            )}
            <p className="mt-1 text-sm text-muted-foreground">{statusMeta.description}</p>
          </div>
          <span
            className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${TONE_BADGE_CLASSES[statusMeta.tone]}`}
          >
            {statusMeta.label}
          </span>
        </div>

        {/* 5-step milestone rail */}
        <ol className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {LIFECYCLE_STEPS.map((step, index) => {
            const reached = index <= activeStep;
            const current = index === activeStep;
            const isLast = index === LIFECYCLE_STEPS.length - 1;
            return (
              <li
                key={step.key}
                className={`rounded-lg border px-3 py-2.5 transition-colors ${
                  isLast ? "col-span-2 sm:col-span-1" : ""
                } ${
                  current
                    ? "border-primary bg-primary/[0.06]"
                    : reached
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-border bg-[var(--surface)]"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] tabular-nums ${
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

        <dl className="mt-5 grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Submitted</dt>
            <dd className="mt-0.5 font-mono text-xs font-medium text-foreground">
              {format(new Date(enquiry.created_at), "dd MMM yyyy, hh:mm a")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Organization / College</dt>
            <dd className="mt-0.5 font-medium text-foreground">{enquiry.company || "Individual"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Reference ID</dt>
            <dd className="mt-0.5 font-mono text-xs font-medium text-foreground">
              {enquiry.id.slice(0, 8).toUpperCase()}
            </dd>
          </div>
        </dl>

        <p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-foreground">
          {enquiry.message}
        </p>
      </section>

      {/* 2. Verification & Payment Section (QR & fee hidden until admin qualifies enquiry) */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold text-foreground">Fee payment</h3>
          </div>
          <span
            className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
          >
            {!isPaymentQualified ? "Pending Verification" : paymentMeta.label}
          </span>
        </div>

        {isVerified ? (
          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <div>
                <p className="font-semibold">Payment Verified</p>
                <p className="mt-0.5 text-emerald-800">
                  {hasFee && (
                    <>
                      Amount: <strong className="font-mono">{formatInr(enquiry.fee_amount)}</strong>
                      {enquiry.utr_number ? " · " : ""}
                    </>
                  )}
                  {enquiry.utr_number ? (
                    <>
                      UTR: <strong className="font-mono">{enquiry.utr_number}</strong>
                    </>
                  ) : !hasFee ? (
                    "Verified by administrator."
                  ) : null}
                </p>
              </div>
            </div>
            {enquiry.payment_verified_at && (
              <span className="font-mono text-xs text-emerald-800">
                {format(new Date(enquiry.payment_verified_at), "dd MMM yyyy, hh:mm a")}
              </span>
            )}
          </div>
        ) : !hasPayment ? (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-sm">
            <p className="font-semibold text-amber-950">Enquiry under review</p>
            <p className="mt-1.5 leading-relaxed text-amber-900">
              Your payment QR code will appear here once your enquiry is approved.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {enquiry.payment_status === "failed" && enquiry.payment_failure_reason && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Payment verification failed</p>
                  <p className="mt-0.5">{enquiry.payment_failure_reason}</p>
                </div>
              </div>
            )}

            {enquiry.payment_status === "utr_submitted" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    UTR <span className="font-mono">{enquiry.utr_number}</span> submitted
                  </p>
                  <p className="mt-0.5 text-blue-800">
                    Your transaction reference is under verification. Once confirmed, your enquiry progresses to the Training stage.
                  </p>
                </div>
              </div>
            )}

            <div className="grid items-center gap-5 rounded-lg border border-border bg-[var(--surface)] p-4 sm:grid-cols-[184px_1fr] sm:p-5">
              <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-white p-3">
                {enquiry.custom_qr_url ? (
                  <img
                    src={enquiry.custom_qr_url}
                    alt={`Payment QR code for ${enquiry.service || "this enquiry"}`}
                    width={160}
                    height={160}
                    className="h-40 w-40 object-contain"
                  />
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`UPI payment QR code for ${formatInr(enquiry.fee_amount)}`}
                    width={160}
                    height={160}
                    className="h-40 w-40 object-contain"
                  />
                ) : (
                  <div className="flex h-40 w-40 items-center justify-center text-xs text-muted-foreground">
                    Loading QR...
                  </div>
                )}
                <span className="mt-2 font-mono text-[11px] text-muted-foreground">
                  Scan with any UPI app
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Payable Amount</p>
                  {hasFee ? (
                    <p className="mt-0.5 flex items-center gap-1 text-2xl font-semibold tabular-nums text-foreground">
                      <IndianRupee className="h-5 w-5 text-primary" aria-hidden="true" />
                      {Number(enquiry.fee_amount).toLocaleString("en-IN")}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-lg font-semibold text-foreground">
                      Scan QR to Pay
                    </p>
                  )}
                  {enquiry.payment_note && (
                    <p className="mt-1 text-xs text-muted-foreground">{enquiry.payment_note}</p>
                  )}
                </div>

                {(enquiry.upi_id || upiUri) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {enquiry.upi_id && (
                      <>
                        <div className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-1.5 text-xs">
                          <span className="text-muted-foreground">UPI ID</span>
                          <code className="font-mono font-semibold text-foreground">
                            {enquiry.upi_id}
                          </code>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleCopy(enquiry.upi_id || "", "UPI ID")}
                          className="h-9 rounded-lg px-3 text-xs font-semibold"
                        >
                          <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          Copy
                        </Button>
                      </>
                    )}
                    {upiUri && (
                      <Button
                        asChild
                        variant="outline"
                        className="h-9 rounded-lg px-3 text-xs font-semibold sm:hidden"
                      >
                        <a href={upiUri}>
                          <Smartphone className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          Open UPI App
                        </a>
                      </Button>
                    )}
                  </div>
                )}

                <form onSubmit={handleUtrSubmit} className="space-y-2 border-t border-border pt-3.5">
                  <Label htmlFor="utr-number" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    UTR / Transaction Reference Number
                  </Label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      id="utr-number"
                      value={utrInput}
                      onChange={(e) => setUtrInput(sanitizeUtrInput(e.target.value))}
                      placeholder="e.g. 429812345678"
                      maxLength={32}
                      required
                      className="h-10 rounded-lg bg-white font-mono uppercase tracking-wider"
                    />
                    <Button
                      type="submit"
                      disabled={submittingUtr}
                      className="h-10 shrink-0 rounded-lg px-5 font-semibold"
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
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-base font-semibold">Certificate photo</h3>
        </div>

        {enquiry.certificate_photo_path && (
          <div className="flex flex-wrap items-center gap-3">
            <EnquiryPhotoPreview enquiryId={enquiry.id} path={enquiry.certificate_photo_path} />
            <p className="text-sm font-medium">Photo uploaded</p>
          </div>
        )}

        {(enquiry.certificate_photo_path || photoUploaded) && !enquiry.certificate_id && (
          <div className="space-y-1 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-950" role="status">
            {enquiry.certificate_email_verified ? (
              <>
                <p>
                  After you complete training, we’ll email your certificate to your verified address{" "}
                  <strong className="break-all">{enquiry.certificate_email || enquiry.email}</strong>.
                </p>
                <p>Check your inbox, Spam, Archive, and Promotions for email updates.</p>
              </>
            ) : (
              <p>Confirm your certificate delivery email below so we can send your certificate after training.</p>
            )}
          </div>
        )}

        {enquiry.certificate_id ? (
          <p className="text-sm text-muted-foreground">Photo uploads close when the certificate is issued.</p>
        ) : isVerified ? (
          <form onSubmit={handlePhotoUpload} className="space-y-3">
            <p id="certificate-photo-help" className="text-sm text-muted-foreground">
              Choose a JPG or PNG headshot up to 5 MB. We’ll compress it before upload. If included, it will appear on your certificate and its verification page.
            </p>
            <div className="grid gap-2 sm:max-w-md">
              <Label htmlFor="enquiry-certificate-photo">
                {enquiry.certificate_photo_path ? "Choose a replacement photo" : "Choose a photo"}
              </Label>
              <Input
                id="enquiry-certificate-photo"
                type="file"
                accept=".jpg,.jpeg,.png"
                aria-describedby={photoError ? "certificate-photo-help certificate-photo-error" : "certificate-photo-help"}
                aria-invalid={Boolean(photoError)}
                onChange={(event) => {
                  setPhoto(event.target.files?.[0] ?? null);
                  setPhotoError("");
                }}
                disabled={savingPhoto}
                className="h-auto min-h-11 py-2"
              />
              {photoError && <p id="certificate-photo-error" role="alert" className="text-sm text-destructive">{photoError}</p>}
            </div>
            <Button type="submit" disabled={!photo || savingPhoto} className="min-h-11 w-full sm:w-auto">
              {savingPhoto ? "Preparing and uploading…" : enquiry.certificate_photo_path ? "Replace photo" : "Upload photo"}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">You can upload a photo here after your payment is confirmed.</p>
        )}
      </section>

      {/* 3. Certificate Delivery Email & Issued Credential */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold text-foreground">
              Certificate delivery
            </h3>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
              enquiry.certificate_email_verified
                ? TONE_BADGE_CLASSES.success
                : TONE_BADGE_CLASSES.warning
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {enquiry.certificate_email_verified ? "Email confirmed" : "Confirm email"}
          </span>
        </div>

        <p className="mt-1.5 text-sm text-muted-foreground">
          Enter your email address twice to confirm where we should send your certificate.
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
              className="h-10 rounded-lg"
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
              className="h-10 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <p className="min-w-0 break-all text-xs text-muted-foreground">
              Delivery email:{" "}
              <span className="font-mono font-semibold text-foreground">
                {enquiry.certificate_email || enquiry.email}
              </span>
            </p>
            <Button
              type="submit"
              variant={enquiry.certificate_email_verified ? "outline" : "default"}
              disabled={savingEmail}
              className="h-10 rounded-lg px-4 font-semibold"
            >
              {savingEmail ? "Verifying..." : "Double-Verify & Save Email"}
            </Button>
          </div>
        </form>

        {enquiry.certificate && (
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Award className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-foreground">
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
            <Button asChild className="h-10 shrink-0 rounded-lg px-4 font-semibold">
              <a
                href={`/verify/${enquiry.certificate.verification_token}`}
                target="_blank"
                rel="noreferrer"
              >
                Open Certificate
                <ExternalLink className="ml-1.5 h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
          </div>
        )}
      </section>

      {/* 4. Advisor & Support Chat */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold text-foreground">Advisor &amp; Support Chat</h3>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {enquiry.messages.length} messages
          </span>
        </div>

        <div className="max-h-80 space-y-3 overflow-y-auto bg-[var(--surface)] px-4 py-4 sm:px-5">
          {enquiry.messages.length === 0 ? (
            <p className="py-5 text-center text-sm text-muted-foreground">
              No messages yet. Ask any question below and our team will reply in this thread.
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
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[75%] ${
                      isUser
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-white text-foreground"
                    }`}
                  >
                    <p
                      className={`mb-0.5 text-[11px] font-semibold ${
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

        <form onSubmit={handleSendMessage} className="border-t border-border p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <Textarea
              rows={2}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Write a message to Nexora support..."
              className="min-h-[44px] flex-1 resize-y rounded-lg"
            />
            <Button
              type="submit"
              disabled={sendingMsg || !chatText.trim()}
              className="h-11 shrink-0 rounded-lg px-5 font-semibold"
            >
              <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {sendingMsg ? "Sending..." : "Send"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
