import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Eye,
  GraduationCap,
  Inbox,
  IndianRupee,
  Link2,
  Mail,
  MessageSquare,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  attachEnquiryCertificate,
  deleteEnquiry,
  getAdminEnquiryDetail,
  getEnquiries,
  issueEnquiryCertificate,
  markEnquiryCertificateSent,
  searchAdminCertificates,
  sendAdminEnquiryMessage,
  setEnquiryFee,
  setEnquiryStage,
  verifyEnquiryPayment,
} from "@/lib/admin.functions";
import { CertificateFields, type CertificateFieldsValue } from "@/components/admin/CertificateFields";
import { EnquiryPhotoPreview } from "@/components/EnquiryPhotoPreview";
import { COMPANY } from "@/lib/company";
import {
  TONE_BADGE_CLASSES,
  formatInr,
  getEnquiryStatusMeta,
  getPaymentStatusMeta,
} from "@/lib/enquiry-status";
import { Pagination } from "@/components/admin/Pagination";
import { QrUploadField } from "@/components/admin/QrUploadField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/sarang/enquiries")({
  component: EnquiriesPage,
});

interface EnquiryCertificateInfo {
  id: string;
  certificate_number: string;
  title: string;
  program?: string | null;
  verification_token: string;
  status: string;
  issued_at: string;
}

function buildCertificateMailtoUrl(
  enquiry: Pick<EnquiryRow, "name" | "email" | "service" | "certificate_email">,
  cert: Pick<EnquiryCertificateInfo, "certificate_number" | "title" | "program" | "issued_at" | "verification_token">,
): string {
  const deliveryEmail = (enquiry.certificate_email || enquiry.email).trim().toLowerCase();
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://nexoradigitalsolutions.me";
  const verifyUrl = `${origin}/verify/${cert.verification_token}`;
  const subject = `Your ${COMPANY.shortName} Certificate (${cert.certificate_number})`;
  const body = [
    `Hello ${enquiry.name},`,
    "",
    `Your ${COMPANY.shortName} certificate has been issued.`,
    "",
    `Certificate Title: ${cert.title}`,
    `Certificate Number: ${cert.certificate_number}`,
    `Program / Service: ${cert.program || enquiry.service || "Advisory & Training"}`,
    `Issued Date: ${cert.issued_at}`,
    "",
    `Verification link: ${verifyUrl}`,
    "",
    `You can also view this credential inside My Enquiries at ${origin}/my-enquiries.`,
    "",
    "Regards,",
    COMPANY.name,
  ].join("\n");
  return `mailto:${encodeURIComponent(deliveryEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

interface EnquiryRow {
  id: string;
  name: string;
  company: string | null;
  email: string;
  phone: string | null;
  service: string | null;
  budget: string | null;
  course_name?: string | null;
  branch_name?: string | null;
  message: string;
  created_at: string;
  status?: string;
  fee_amount?: number | null;
  upi_id?: string | null;
  custom_qr_url?: string | null;
  payment_note?: string | null;
  payment_status?: string;
  utr_number?: string | null;
  utr_submitted_at?: string | null;
  payment_verified_at?: string | null;
  payment_failure_reason?: string | null;
  certificate_email?: string | null;
  certificate_email_verified?: boolean;
  certificate_id?: string | null;
  certificate_sent_at?: string | null;
  certificate_photo_path?: string | null;
  certificate?: EnquiryCertificateInfo | null;
  message_count?: number;
}

interface EnquiryMsgRow {
  id: string;
  sender_role: string;
  sender_name: string;
  body: string;
  created_at: string;
}

const STATUS_FILTERS = [
  { value: "all", label: "All statuses" },
  { value: "submitted", label: "Submitted" },
  { value: "in_review", label: "In Review" },
  { value: "payment_pending", label: "Payment Required" },
  { value: "payment_submitted", label: "UTR Pending Verification" },
  { value: "verified", label: "Payment Verified" },
  { value: "payment_failed", label: "Payment Failed" },
  { value: "training", label: "Training in Progress" },
  { value: "completed", label: "Certification Issued" },
] as const;

const ADMIN_UPI_STORAGE_KEY = "nexora_admin_upi_id";

function EnquiriesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const { data, isLoading } = useQuery({
    queryKey: ["enquiries", debouncedSearch, statusFilter, page],
    queryFn: () =>
      getEnquiries({
        data: {
          search: debouncedSearch,
          status: statusFilter,
          page,
          pageSize: 15,
        },
      }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteEnquiry({ data: { id } }),
    onSuccess: () => {
      toast.success("Enquiry removed");
      setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ["enquiries"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err: Error) => toast.error(err.message || "Could not delete enquiry"),
  });

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-4 p-1 sm:space-y-6 sm:p-4 lg:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Enquiries &amp; Client Support
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Manage client messages, enable UPI fee QR codes, verify UTR references, and issue certificates.
          </p>
        </div>
        {data && (
          <div className="inline-flex shrink-0 self-start items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 sm:self-auto">
            <Inbox className="h-4 w-4 text-primary" />
            <span>{data.total} total</span>
          </div>
        )}
      </div>

      {data && data.schemaReady === false && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Database schema upgrade pending:</strong> Run{" "}
          <code className="break-all font-mono text-xs sm:text-sm">
            supabase/migrations/20261217234000_user_enquiries_chat_payment.sql
          </code>{" "}
          in your Supabase SQL Editor to enable chat, fee QR billing, UTR verification, and certificate linking.
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center">
          <div className="relative w-full min-w-0 sm:w-96">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search name, email, company, service, or message..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 bg-white pl-9 sm:h-10"
            />
          </div>
          <select
            aria-label="Filter enquiries by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-base text-slate-800 outline-none focus:ring-2 focus:ring-primary/30 sm:h-10 sm:w-56 sm:text-sm"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Mobile Enquiry Cards */}
        <div className="divide-y divide-slate-200 md:hidden">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-4 w-52" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-11 w-full rounded-md" />
              </div>
            ))
          ) : !data || data.rows.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-slate-500">
              No enquiries found matching the current filter.
            </div>
          ) : (
            (data.rows as EnquiryRow[]).map((row) => {
              const statusMeta = getEnquiryStatusMeta(row.status);
              const paymentMeta = getPaymentStatusMeta(row.payment_status);
              return (
                <div
                  key={row.id}
                  onClick={() => setSelectedId(row.id)}
                  className="cursor-pointer space-y-3 p-4 transition-colors active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 break-words">
                        {row.name}
                      </div>
                      {row.company && (
                        <div className="text-xs text-slate-500 break-words">
                          {row.company}
                        </div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_BADGE_CLASSES[statusMeta.tone]}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="space-y-0.5 text-xs text-slate-600">
                    <div className="break-all font-medium text-slate-700">{row.email}</div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-500">
                      {row.phone && <span>{row.phone}</span>}
                      <span>
                        {format(new Date(row.created_at), "MMM d, yyyy · h:mm a")}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="secondary"
                      className="max-w-full whitespace-normal text-left font-normal"
                    >
                      {row.service || "General"}
                    </Badge>
                    {row.course_name && (
                      <Badge
                        variant="outline"
                        className="max-w-full whitespace-normal text-left text-xs font-normal"
                      >
                        {row.course_name}
                        {row.branch_name ? ` · ${row.branch_name}` : ""}
                      </Badge>
                    )}
                  </div>

                  {row.message && (
                    <p className="line-clamp-2 break-words text-xs text-slate-600">
                      {row.message}
                    </p>
                  )}

                  <div className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                    <div className="min-w-0 space-y-1">
                      {row.fee_amount && row.fee_amount > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5 font-mono font-semibold text-slate-900">
                          <span>{formatInr(row.fee_amount)}</span>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 font-sans text-[10px] ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
                          >
                            {paymentMeta.label}
                          </span>
                        </div>
                      ) : row.custom_qr_url ? (
                        <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                          <span>Custom QR</span>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
                          >
                            {paymentMeta.label}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">No fee configured</span>
                      )}
                      {row.utr_number && (
                        <div className="break-all font-mono text-[11px] text-slate-700">
                          UTR: {row.utr_number}
                        </div>
                      )}
                      {row.certificate && (
                        <div className="break-all font-mono text-[11px] font-medium text-emerald-700">
                          Cert: {row.certificate.certificate_number}
                        </div>
                      )}
                    </div>
                  </div>

                  <div onClick={(e) => e.stopPropagation()}>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setSelectedId(row.id)}
                      aria-label={`Manage enquiry from ${row.name}`}
                      className="min-h-[44px] w-full justify-center"
                    >
                      <Eye className="mr-1.5 h-4 w-4" />
                      Manage
                      {Boolean(row.message_count && row.message_count > 0) && (
                        <span className="ml-1.5 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                          {row.message_count}
                        </span>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>Received</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Service &amp; Stage</TableHead>
                <TableHead>Fee / UTR / Certificate</TableHead>
                <TableHead className="text-right">Workspace</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-44" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="ml-auto h-8 w-20" /></TableCell>
                  </TableRow>
                ))
              ) : !data || data.rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center text-slate-500">
                    No enquiries found matching the current filter.
                  </TableCell>
                </TableRow>
              ) : (
                (data.rows as EnquiryRow[]).map((row) => {
                  const statusMeta = getEnquiryStatusMeta(row.status);
                  const paymentMeta = getPaymentStatusMeta(row.payment_status);
                  return (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer hover:bg-slate-50/80"
                      onClick={() => setSelectedId(row.id)}
                    >
                      <TableCell className="whitespace-nowrap align-top text-xs text-slate-600">
                        {format(new Date(row.created_at), "MMM d, yyyy")}
                        <div className="text-slate-400">
                          {format(new Date(row.created_at), "h:mm a")}
                        </div>
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="font-medium text-slate-900">{row.name}</div>
                        {row.company && (
                          <div className="text-xs text-slate-500">{row.company}</div>
                        )}
                        <div className="mt-0.5 break-all text-xs text-slate-600">{row.email}</div>
                        {row.phone && (
                          <div className="text-xs text-slate-500">{row.phone}</div>
                        )}
                      </TableCell>
                      <TableCell className="align-top space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="font-normal">
                            {row.service || "General"}
                          </Badge>
                          {row.course_name && (
                            <Badge variant="outline" className="font-normal text-xs">
                              {row.course_name}
                              {row.branch_name ? ` · ${row.branch_name}` : ""}
                            </Badge>
                          )}
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE_BADGE_CLASSES[statusMeta.tone]}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="max-w-xs line-clamp-2 text-xs text-slate-600">
                          {row.message}
                        </p>
                      </TableCell>
                      <TableCell className="align-top text-xs space-y-1">
                        {row.fee_amount && row.fee_amount > 0 ? (
                          <div className="font-mono font-semibold text-slate-900">
                            {formatInr(row.fee_amount)}{" "}
                            <span
                              className={`ml-1 inline-flex rounded-full border px-1.5 py-0.2 text-[10px] ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
                            >
                              {paymentMeta.label}
                            </span>
                          </div>
                        ) : row.custom_qr_url ? (
                          <div className="font-medium text-slate-900">
                            Custom QR{" "}
                            <span
                              className={`ml-1 inline-flex rounded-full border px-1.5 py-0.2 text-[10px] ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
                            >
                              {paymentMeta.label}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">No fee configured</span>
                        )}
                        {row.utr_number && (
                          <div className="break-all font-mono text-[11px] text-slate-700">
                            UTR: {row.utr_number}
                          </div>
                        )}
                        {row.certificate && (
                          <div className="break-all font-mono text-[11px] font-medium text-emerald-700">
                            Cert: {row.certificate.certificate_number}
                          </div>
                        )}
                      </TableCell>
                      <TableCell
                        className="whitespace-nowrap text-right align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedId(row.id)}
                          aria-label={`Manage enquiry from ${row.name}`}
                        >
                          <Eye className="mr-1.5 h-3.5 w-3.5" />
                          Manage
                          {Boolean(row.message_count && row.message_count > 0) && (
                            <span className="ml-1.5 rounded-full bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                              {row.message_count}
                            </span>
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {!isLoading && data && (
          <div className="border-t border-slate-100 [&>div]:flex-wrap [&>div]:gap-3 [&>div]:px-4 [&>div]:py-3.5 [&_button]:min-h-[40px]">
            <Pagination
              page={page}
              pageSize={15}
              total={data.total}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      <AdminEnquiryDialog
        enquiryId={selectedId}
        onClose={() => setSelectedId(null)}
        onDelete={(id) => deleteMut.mutate(id)}
        deleting={deleteMut.isPending}
        onMutated={() => {
          queryClient.invalidateQueries({ queryKey: ["enquiries"] });
          queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
        }}
      />
    </div>
  );
}

function AdminEnquiryDialog({
  enquiryId,
  onClose,
  onDelete,
  deleting,
  onMutated,
}: {
  enquiryId: string | null;
  onClose: () => void;
  onDelete: (id: string) => void;
  deleting: boolean;
  onMutated: () => void;
}) {
  const queryClient = useQueryClient();

  const { data: detail, isLoading } = useQuery({
    queryKey: ["admin-enquiry-detail", enquiryId],
    enabled: Boolean(enquiryId),
    refetchInterval: enquiryId ? 8000 : false,
    queryFn: () => getAdminEnquiryDetail({ data: { id: enquiryId! } }),
  });

  const enquiry = detail?.enquiry as EnquiryRow | undefined;
  const certificate = detail?.certificate as EnquiryCertificateInfo | null | undefined;
  const messages = (detail?.messages ?? []) as EnquiryMsgRow[];
  const courseDefault = detail?.courseDefault ?? null;
  const globalPayment = detail?.globalPayment ?? null;

  // Tab & Chat state
  const [activeTab, setActiveTab] = useState("chat");
  const [replyBody, setReplyBody] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Fee & QR state
  const [feeMode, setFeeMode] = useState<"course_default" | "global" | "custom">("custom");
  const [feeAmount, setFeeAmount] = useState("");
  const [upiId, setUpiId] = useState("");
  const [customQrUrl, setCustomQrUrl] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [failureReason, setFailureReason] = useState("");

  // Certificate state
  const [certMode, setCertMode] = useState<"existing" | "new">("existing");
  const [changingCertificate, setChangingCertificate] = useState(false);
  const [certSearch, setCertSearch] = useState("");
  const [selectedExistingCertId, setSelectedExistingCertId] = useState("");
  const [certFields, setCertFields] = useState<CertificateFieldsValue>({
    title: "",
    certType: "Completion",
    issuedAt: "",
  });
  const [includePhoto, setIncludePhoto] = useState(true);
  const [issuedResult, setIssuedResult] = useState<{
    verifyUrl: string;
    mailtoUrl: string;
    emailSent: boolean;
    deliveryEmail: string;
  } | null>(null);

  const { data: manualCertsData, isLoading: loadingManualCerts } = useQuery({
    queryKey: ["admin-manual-certificates", certSearch],
    enabled: Boolean(enquiryId) && activeTab === "certificate" && (!certificate || changingCertificate),
    queryFn: () => searchAdminCertificates({ data: { search: certSearch.trim(), limit: 80 } }),
  });

  useEffect(() => {
    if (!enquiry) return;
    const savedUpi =
      typeof window !== "undefined" ? window.localStorage.getItem(ADMIN_UPI_STORAGE_KEY) || "" : "";
    const defaultMode =
      enquiry.payment_status === "none" && courseDefault
        ? "course_default"
        : enquiry.payment_status === "none" && globalPayment
          ? "global"
          : "custom";
    setFeeMode(defaultMode);
    if (enquiry.fee_amount != null || enquiry.custom_qr_url) {
      setFeeAmount(enquiry.fee_amount != null ? String(enquiry.fee_amount) : "");
      setUpiId(enquiry.upi_id || savedUpi);
      setCustomQrUrl(enquiry.custom_qr_url || "");
      setPaymentNote(enquiry.payment_note || enquiry.service || "");
    } else if (defaultMode === "course_default" && courseDefault) {
      setFeeAmount(courseDefault.feeAmount != null ? String(courseDefault.feeAmount) : "");
      setUpiId(courseDefault.upiId || savedUpi);
      setCustomQrUrl(courseDefault.customQrUrl || "");
      setPaymentNote(courseDefault.paymentNote || enquiry.service || "");
    } else if (defaultMode === "global" && globalPayment) {
      setFeeAmount(globalPayment.feeAmount != null ? String(globalPayment.feeAmount) : "");
      setUpiId(globalPayment.upiId || savedUpi);
      setCustomQrUrl(globalPayment.customQrUrl || "");
      setPaymentNote(globalPayment.paymentNote || enquiry.service || "");
    } else {
      setFeeAmount("");
      setUpiId(savedUpi);
      setCustomQrUrl("");
      setPaymentNote(enquiry.service || "");
    }
    setFailureReason(enquiry.payment_failure_reason || "");
    setActiveTab("chat");
    setCertMode("existing");
    setChangingCertificate(false);
    setCertSearch("");
    setSelectedExistingCertId("");
    setCertFields({
      title: enquiry.service ? `${enquiry.service} Completion` : "Project & Advisory Certification",
      certType: enquiry.service?.toLowerCase().includes("startup") ? "Training" : "Completion",
      program: enquiry.course_name || enquiry.service || "",
      internshipPeriod: "",
      organization: COMPANY.name,
      issuedAt: format(new Date(), "yyyy-MM-dd"),
      expiresAt: "",
      description: "",
    });
    setIncludePhoto(true);
    setIssuedResult(null);
  }, [enquiry?.id]);

  function selectFeePreset(nextMode: "course_default" | "global" | "custom") {
    setFeeMode(nextMode);
    const savedUpi =
      typeof window !== "undefined" ? window.localStorage.getItem(ADMIN_UPI_STORAGE_KEY) || "" : "";
    if (nextMode === "course_default" && courseDefault) {
      setFeeAmount(courseDefault.feeAmount != null ? String(courseDefault.feeAmount) : "");
      setUpiId(courseDefault.upiId || globalPayment?.upiId || savedUpi);
      setCustomQrUrl(courseDefault.customQrUrl || globalPayment?.customQrUrl || "");
      setPaymentNote(courseDefault.paymentNote || enquiry?.service || "");
    } else if (nextMode === "global" && globalPayment) {
      setFeeAmount(globalPayment.feeAmount != null ? String(globalPayment.feeAmount) : "");
      setUpiId(globalPayment.upiId || savedUpi);
      setCustomQrUrl(globalPayment.customQrUrl || "");
      setPaymentNote(globalPayment.paymentNote || enquiry?.service || "");
    }
  }

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length]);

  const refreshDetail = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-enquiry-detail", enquiryId] });
    onMutated();
  };

  const replyMut = useMutation({
    mutationFn: () =>
      sendAdminEnquiryMessage({
        data: { id: enquiry!.id, body: replyBody.trim() },
      }),
    onSuccess: () => {
      setReplyBody("");
      toast.success("Reply sent to client workspace");
      refreshDetail();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const feeMut = useMutation({
    mutationFn: (clearFee: boolean) => {
      if (clearFee) {
        return setEnquiryFee({ data: { id: enquiry!.id, mode: "clear" } });
      }
      const amount = feeAmount.trim() ? Number(feeAmount) : 0;
      const effectiveUpi = upiId.trim();
      const effectiveQr = customQrUrl.trim();
      if (Number.isNaN(amount) || amount < 0) {
        throw new Error("Enter a valid non-negative INR fee.");
      }
      if (amount <= 0 && !effectiveQr) {
        throw new Error("Enter a fee amount greater than 0, or upload a custom QR image.");
      }
      if (!effectiveQr && effectiveUpi.length < 3) {
        throw new Error("Enter a receiving UPI ID or upload a custom QR image.");
      }
      if (effectiveUpi && typeof window !== "undefined") {
        window.localStorage.setItem(ADMIN_UPI_STORAGE_KEY, effectiveUpi);
      }
      return setEnquiryFee({
        data: {
          id: enquiry!.id,
          mode: feeMode,
          feeAmount: amount,
          upiId: effectiveUpi,
          customQrUrl: effectiveQr,
          paymentNote: paymentNote.trim(),
        },
      });
    },
    onSuccess: (_, clearFee) => {
      toast.success(
        clearFee
          ? "Payment cleared — enquiry returned to review"
          : "Enquiry qualified for payment — QR & fee unlocked in My Enquiries",
      );
      refreshDetail();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const verifyMut = useMutation({
    mutationFn: (approved: boolean) =>
      verifyEnquiryPayment({
        data: {
          id: enquiry!.id,
          approved,
          reason: approved ? "" : failureReason.trim(),
        },
      }),
    onSuccess: (_, approved) => {
      toast.success(approved ? "Payment marked verified" : "Payment marked failed");
      refreshDetail();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const attachCertMut = useMutation({
    mutationFn: () =>
      attachEnquiryCertificate({
        data: {
          id: enquiry!.id,
          certificateId: selectedExistingCertId,
          siteOrigin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      }),
    onSuccess: (res) => {
      setIssuedResult({
        verifyUrl: res.verifyUrl,
        mailtoUrl: res.mailtoUrl,
        emailSent: res.emailSent,
        deliveryEmail: res.deliveryEmail,
      });
      setChangingCertificate(false);
      setSelectedExistingCertId("");
      toast.success(
        res.emailSent
          ? `Certificate ${res.certificate.certificate_number} linked & emailed to ${res.deliveryEmail}`
          : `Certificate ${res.certificate.certificate_number} linked & live in My Enquiries`,
      );
      refreshDetail();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const needsDeliveryEmail = Boolean(enquiry?.certificate_photo_path && !enquiry.certificate_email_verified);
  const canIncludePhoto = enquiry?.payment_status === "verified" && Boolean(enquiry.certificate_photo_path);

  const certMut = useMutation({
    mutationFn: () =>
      issueEnquiryCertificate({
        data: {
          id: enquiry!.id,
          ...certFields,
          photoPath: canIncludePhoto && includePhoto ? enquiry!.certificate_photo_path : null,
          expectedCertificateId: enquiry!.certificate_id ?? null,
          siteOrigin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      }),
    onSuccess: (res) => {
      setIssuedResult({
        verifyUrl: res.verifyUrl,
        mailtoUrl: res.mailtoUrl,
        emailSent: res.emailSent,
        deliveryEmail: res.deliveryEmail,
      });
      toast.success(
        res.emailSent
          ? `Certificate issued & emailed to ${res.deliveryEmail}`
          : "Certificate issued — ready to open or dispatch via email",
      );
      refreshDetail();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const markSentMut = useMutation({
    mutationFn: () => markEnquiryCertificateSent({ data: { id: enquiry!.id } }),
    onSuccess: () => {
      toast.success("Certificate marked as emailed");
      refreshDetail();
    },
  });

  const stageMut = useMutation({
    mutationFn: (status: "in_review" | "training" | "verified") =>
      setEnquiryStage({ data: { id: enquiry!.id, status } }),
    onSuccess: (_, nextStatus) => {
      toast.success(
        nextStatus === "training"
          ? "Moved enquiry to Training stage"
          : "Stage updated",
      );
      refreshDetail();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const statusMeta = getEnquiryStatusMeta(enquiry?.status);
  const paymentMeta = getPaymentStatusMeta(enquiry?.payment_status);

  return (
    <Dialog open={Boolean(enquiryId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl p-4 sm:max-w-3xl sm:p-6">
        {isLoading || !enquiry ? (
          <div className="space-y-4 py-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : (
          <>
            <DialogHeader className="text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                <DialogTitle className="min-w-0 break-words text-left text-lg sm:text-xl">
                  {enquiry.name}
                </DialogTitle>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASSES[statusMeta.tone]}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <DialogDescription className="break-words text-left">
                Received {format(new Date(enquiry.created_at), "PPP 'at' p")} ·{" "}
                {enquiry.service || "General Enquiry"}
                {enquiry.course_name
                  ? ` · ${enquiry.course_name}${enquiry.branch_name ? ` (${enquiry.branch_name})` : ""}`
                  : ""}
              </DialogDescription>
            </DialogHeader>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-2 min-w-0">
              <TabsList className="grid h-auto w-full grid-cols-3 gap-1 p-1">
                <TabsTrigger
                  value="chat"
                  className="min-h-[42px] min-w-0 flex-wrap justify-center gap-1 px-1.5 py-1.5 text-center text-xs leading-tight whitespace-normal sm:min-h-[36px] sm:flex-nowrap sm:gap-1.5 sm:px-3 sm:text-sm sm:whitespace-nowrap"
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">Chat ({messages.length})</span>
                  <span className="hidden sm:inline">Overview &amp; Chat ({messages.length})</span>
                </TabsTrigger>
                <TabsTrigger
                  value="payment"
                  className="min-h-[42px] min-w-0 flex-wrap justify-center gap-1 px-1.5 py-1.5 text-center text-xs leading-tight whitespace-normal sm:min-h-[36px] sm:flex-nowrap sm:gap-1.5 sm:px-3 sm:text-sm sm:whitespace-nowrap"
                >
                  <QrCode className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">Fee &amp; UTR</span>
                  <span className="hidden sm:inline">Fee &amp; UTR Verify</span>
                </TabsTrigger>
                <TabsTrigger
                  value="certificate"
                  className="min-h-[42px] min-w-0 flex-wrap justify-center gap-1 px-1.5 py-1.5 text-center text-xs leading-tight whitespace-normal sm:min-h-[36px] sm:flex-nowrap sm:gap-1.5 sm:px-3 sm:text-sm sm:whitespace-nowrap"
                >
                  <Award className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">Certificate</span>
                  <span className="hidden sm:inline">Certificate &amp; Mail</span>
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Overview & Support Chat */}
              <TabsContent value="chat" className="min-w-0 space-y-4 pt-2">
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <span className="block text-xs text-slate-500">Account Email</span>
                    <span className="font-medium break-all text-slate-900">{enquiry.email}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs text-slate-500">Phone / Organization</span>
                    <span className="font-medium break-words text-slate-900">
                      {enquiry.phone || "—"} {enquiry.company ? `· ${enquiry.company}` : ""}
                    </span>
                  </div>
                  <div className="min-w-0 sm:col-span-2">
                    <span className="block text-xs text-slate-500">Original Enquiry Message</span>
                    <p className="mt-1 whitespace-pre-wrap break-words text-slate-800">{enquiry.message}</p>
                  </div>
                  <div className="flex flex-col gap-2 border-t border-slate-200 pt-2.5 sm:col-span-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <span className="text-xs font-medium text-slate-600">
                      Workflow Stage Controls
                    </span>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                      <Button
                        type="button"
                        size="sm"
                        variant={enquiry.status === "in_review" ? "default" : "outline"}
                        disabled={stageMut.isPending}
                        onClick={() => stageMut.mutate("in_review")}
                        className="min-h-[44px] sm:min-h-0"
                      >
                        In Review
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={enquiry.status === "training" ? "default" : "outline"}
                        disabled={stageMut.isPending}
                        onClick={() => stageMut.mutate("training")}
                        className="h-auto min-h-[44px] whitespace-normal py-1.5 text-center sm:h-8 sm:min-h-0 sm:whitespace-nowrap sm:py-0"
                      >
                        <GraduationCap className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                        <span>{enquiry.status === "training" ? "Training Active" : "Move to Training"}</span>
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
                    Two-Way Client Conversation
                  </div>
                  <div className="max-h-64 space-y-2.5 overflow-y-auto bg-slate-50/40 p-3.5">
                    {messages.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">
                        No messages in this thread yet. Send an update below to notify the client in My Enquiries.
                      </p>
                    ) : (
                      messages.map((m) => {
                        const isAdmin = m.sender_role === "admin";
                        return (
                          <div
                            key={m.id}
                            className={`flex min-w-0 flex-col ${isAdmin ? "items-end" : "items-start"}`}
                          >
                            <div
                              className={`min-w-0 max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm sm:max-w-[85%] ${
                                isAdmin
                                  ? "bg-primary text-primary-foreground"
                                  : "border border-slate-200 bg-white text-slate-900"
                              }`}
                            >
                              <p
                                className={`mb-0.5 text-[11px] font-semibold ${
                                  isAdmin ? "text-primary-foreground/85" : "text-primary"
                                }`}
                              >
                                {m.sender_name}
                              </p>
                              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                                {m.body}
                              </p>
                            </div>
                            <span className="mt-0.5 px-1 font-mono text-[10px] text-slate-400">
                              {format(new Date(m.created_at), "dd MMM, h:mm a")}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (replyBody.trim()) replyMut.mutate();
                    }}
                    className="flex flex-col gap-2 border-t border-slate-200 p-3 sm:flex-row sm:items-end"
                  >
                    <Textarea
                      rows={2}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Reply directly to the client's My Enquiries portal..."
                      className="min-w-0 flex-1"
                    />
                    <Button
                      type="submit"
                      disabled={replyMut.isPending || !replyBody.trim()}
                      className="min-h-[44px] w-full shrink-0 sm:min-h-[40px] sm:w-auto"
                    >
                      <Send className="mr-1.5 h-4 w-4" />
                      {replyMut.isPending ? "Sending..." : "Send Reply"}
                    </Button>
                  </form>
                </div>
              </TabsContent>

              {/* Tab 2: Qualification, Fee QR Configuration & UTR Verification */}
              <TabsContent value="payment" className="min-w-0 space-y-5 pt-2">
                <div className="min-w-0 space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {enquiry.payment_status === "none"
                          ? "Step 1: Verify Photo & Qualify for Payment"
                          : "Qualified Payment Fee & QR Code"}
                      </h3>
                      <p className="text-xs text-slate-600">
                        Fees &amp; QR remain locked for the client until you qualify this enquiry using a course/branch default, global QR, or custom configuration.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {detail?.autoPaymentEnabled && (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                          Auto Payment ON
                        </Badge>
                      )}
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
                      >
                        {paymentMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Preset selector: Course/Branch Default, Global, or Custom */}
                  <div className="grid min-w-0 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={!courseDefault}
                      onClick={() => selectFeePreset("course_default")}
                      className={`min-h-[44px] min-w-0 rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        feeMode === "course_default"
                          ? "border-primary bg-primary/5 font-semibold text-slate-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="block font-semibold">Course / Branch Default</span>
                      <span className="mt-0.5 block break-all font-mono text-[11px] text-slate-500">
                        {courseDefault
                          ? `${courseDefault.feeAmount ? formatInr(courseDefault.feeAmount) : "Set fee"} · ${courseDefault.sourceLabel}`
                          : "No course/service default"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!globalPayment}
                      onClick={() => selectFeePreset("global")}
                      className={`min-h-[44px] min-w-0 rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        feeMode === "global"
                          ? "border-primary bg-primary/5 font-semibold text-slate-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="block font-semibold">Use Global QR / Fee</span>
                      <span className="mt-0.5 block break-all font-mono text-[11px] text-slate-500">
                        {globalPayment
                          ? `${globalPayment.feeAmount ? formatInr(globalPayment.feeAmount) : "QR"} ${globalPayment.upiId || ""}`
                          : "Configure in Services & QRs"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => selectFeePreset("custom")}
                      className={`min-h-[44px] min-w-0 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        feeMode === "custom"
                          ? "border-primary bg-primary/5 font-semibold text-slate-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="block font-semibold">Custom for Enquiry</span>
                      <span className="mt-0.5 block text-[11px] text-slate-500">
                        Override fee, UPI ID, or gallery QR
                      </span>
                    </button>
                  </div>

                  <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                    <div className="min-w-0 space-y-1">
                      <Label htmlFor="admin-fee-amount">Fee Amount (INR)</Label>
                      <div className="relative">
                        <IndianRupee className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          id="admin-fee-amount"
                          type="number"
                          min="0"
                          step="1"
                          value={feeAmount}
                          onChange={(e) => {
                            setFeeMode("custom");
                            setFeeAmount(e.target.value);
                          }}
                          placeholder="e.g. 300"
                          className="h-11 bg-white pl-9 font-mono sm:h-9"
                        />
                      </div>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <Label htmlFor="admin-upi-id">Receiving UPI ID (optional if uploading QR)</Label>
                      <Input
                        id="admin-upi-id"
                        value={upiId}
                        onChange={(e) => {
                          setFeeMode("custom");
                          setUpiId(e.target.value);
                        }}
                        placeholder="nexoradigital@okicici"
                        className="h-11 bg-white font-mono sm:h-9"
                      />
                    </div>
                    <div className="min-w-0 space-y-1 sm:col-span-2">
                      <Label htmlFor="admin-payment-note">Payment Description / Note</Label>
                      <Input
                        id="admin-payment-note"
                        value={paymentNote}
                        onChange={(e) => {
                          setFeeMode("custom");
                          setPaymentNote(e.target.value);
                        }}
                        placeholder="Startup Mentorship & Certification Fee"
                        className="h-11 bg-white sm:h-9"
                      />
                    </div>
                    <div className="min-w-0 sm:col-span-2">
                      <QrUploadField
                        idPrefix="admin-enq-qr"
                        customQrUrl={customQrUrl}
                        onCustomQrChange={(url) => {
                          setFeeMode("custom");
                          setCustomQrUrl(url);
                        }}
                        upiId={upiId}
                        amount={feeAmount ? Number(feeAmount) : null}
                        note={paymentNote || enquiry.service}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <Button
                      type="button"
                      disabled={feeMut.isPending}
                      onClick={() => feeMut.mutate(false)}
                      className="h-auto min-h-[44px] w-full whitespace-normal py-2.5 text-center sm:min-h-[40px] sm:w-auto sm:whitespace-nowrap"
                    >
                      <QrCode className="mr-1.5 h-4 w-4 shrink-0" />
                      <span>
                        {enquiry.payment_status === "none"
                          ? "Qualified for Payment & Show QR"
                          : "Update Payment Fee & QR"}
                      </span>
                    </Button>
                    {(Boolean(enquiry.fee_amount && enquiry.fee_amount > 0) ||
                      Boolean(enquiry.custom_qr_url) ||
                      enquiry.payment_status !== "none") && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={feeMut.isPending}
                        onClick={() => feeMut.mutate(true)}
                        className="min-h-[44px] w-full sm:min-h-[40px] sm:w-auto"
                      >
                        Revoke / Clear Payment
                      </Button>
                    )}
                  </div>
                </div>

                {/* UTR Review Section */}
                <div className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    UTR Verification Desk
                  </h3>

                  {!enquiry.utr_number ? (
                    <p className="text-xs text-slate-500">
                      No UTR has been submitted by the client yet. Once they scan the QR and enter their UTR number, it appears here for verification.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
                        <div className="min-w-0">
                          <span className="text-xs text-slate-500">Client Submitted UTR: </span>
                          <code className="break-all font-mono text-base font-bold text-slate-900">
                            {enquiry.utr_number}
                          </code>
                        </div>
                        {enquiry.utr_submitted_at && (
                          <span className="font-mono text-xs text-slate-500">
                            {format(new Date(enquiry.utr_submitted_at), "dd MMM yyyy, h:mm a")}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="admin-fail-reason" className="text-xs">
                          Failure / Rejection Reason (shown to client only if marked Failed)
                        </Label>
                        <Input
                          id="admin-fail-reason"
                          value={failureReason}
                          onChange={(e) => setFailureReason(e.target.value)}
                          placeholder="e.g. UTR not found on statement — please re-verify the 12 digits"
                          className="h-11 sm:h-9"
                        />
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <Button
                          type="button"
                          className="min-h-[44px] w-full bg-emerald-600 text-white hover:bg-emerald-700 sm:min-h-[40px] sm:w-auto"
                          disabled={verifyMut.isPending}
                          onClick={() => verifyMut.mutate(true)}
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4 shrink-0" />
                          <span>Verify Payment (Success)</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-[44px] w-full border-red-200 text-red-700 hover:bg-red-50 sm:min-h-[40px] sm:w-auto"
                          disabled={verifyMut.isPending}
                          onClick={() => verifyMut.mutate(false)}
                        >
                          <XCircle className="mr-1.5 h-4 w-4 shrink-0" />
                          <span>Mark Failed</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 3: Certificate Delivery Email & Issuance */}
              <TabsContent value="certificate" className="min-w-0 space-y-4 pt-2">
                <div
                  className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
                    enquiry.certificate_email_verified
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : "border-amber-200 bg-amber-50 text-amber-950"
                  }`}
                >
                  {enquiry.certificate_email_verified ? (
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      Delivery email{" "}
                      <code className="break-all font-mono">
                        {enquiry.certificate_email || enquiry.email}
                      </code>
                    </p>
                    <p className="mt-0.5 text-xs">
                      {enquiry.certificate_email_verified
                        ? "Confirmed by the client in My Enquiries."
                        : needsDeliveryEmail
                          ? "The client must confirm this address in My Enquiries before you issue or link a certificate."
                          : "Using the enquiry email until the client confirms a delivery address."}
                    </p>
                  </div>
                </div>

                {enquiry.status === "verified" && !certificate && (
                  <div className="flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 sm:flex-row sm:items-center sm:justify-between">
                    <span className="min-w-0">
                      Payment verified — advance this client to the <strong>Training</strong> stage before issuing certification.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      disabled={stageMut.isPending}
                      onClick={() => stageMut.mutate("training")}
                      className="min-h-[44px] w-full shrink-0 sm:min-h-0 sm:w-auto"
                    >
                      <GraduationCap className="mr-1.5 h-4 w-4" />
                      Start Training Stage
                    </Button>
                  </div>
                )}

                <section className="space-y-2 rounded-lg border border-border bg-background px-4 py-3">
                  <h3 className="text-sm font-semibold">Certificate photo</h3>
                  {enquiry.certificate_photo_path ? (
                    <EnquiryPhotoPreview enquiryId={enquiry.id} path={enquiry.certificate_photo_path} />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {enquiry.payment_status === "verified"
                        ? "The client can upload a photo in My Enquiries."
                        : "The client can upload a photo after payment is confirmed."}
                    </p>
                  )}
                </section>

                {(certificate || issuedResult) && (
                  <div className="min-w-0 space-y-3 rounded-lg border border-emerald-200 bg-white p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 break-words">
                          {certificate?.title || certFields.title}
                        </p>
                        {certificate && (
                          <p className="break-all font-mono text-xs text-slate-600">
                            {certificate.certificate_number} · Issued {certificate.issued_at}
                          </p>
                        )}
                        <p className="mt-1 break-words text-xs text-slate-600">
                          {enquiry.certificate_sent_at || issuedResult?.emailSent ? (
                            <>
                              Sent to{" "}
                              <span className="break-all font-mono">
                                {issuedResult?.deliveryEmail ||
                                  enquiry.certificate_email ||
                                  enquiry.email}
                              </span>
                            </>
                          ) : (
                            "Certificate attached and live in My Enquiries. Email dispatch is optional below."
                          )}
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">
                        {(certificate?.verification_token || issuedResult?.verifyUrl) && (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="min-h-[44px] w-full shrink-0 sm:min-h-0 sm:w-auto"
                          >
                            <a
                              href={
                                certificate
                                  ? `/verify/${certificate.verification_token}`
                                  : issuedResult!.verifyUrl
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              View <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                            </a>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setChangingCertificate((prev) => !prev)}
                          className="min-h-[44px] w-full shrink-0 sm:min-h-0 sm:w-auto"
                        >
                          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                          {changingCertificate ? "Keep Current" : "Change Certificate"}
                        </Button>
                      </div>
                    </div>

                    {(!issuedResult?.emailSent && (certificate || issuedResult)) && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                        <Button
                          asChild
                          size="sm"
                          className="h-auto min-h-[44px] w-full whitespace-normal py-2.5 text-center sm:min-h-0 sm:w-auto sm:whitespace-nowrap"
                        >
                          <a
                            href={
                              issuedResult?.mailtoUrl ||
                              (certificate ? buildCertificateMailtoUrl(enquiry, certificate) : "#")
                            }
                            onClick={() => markSentMut.mutate()}
                          >
                            <Mail className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                            <span>Send Certificate via Mail App &amp; Mark Sent</span>
                          </a>
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {(!(certificate || issuedResult) || changingCertificate) && (
                  <div className="min-w-0 space-y-4 rounded-lg border border-slate-200 bg-white p-4">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setCertMode("existing")}
                        className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          certMode === "existing"
                            ? "border-primary bg-primary/5 text-slate-900"
                            : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <Link2 className="h-4 w-4 shrink-0 text-primary" />
                        <span>Link existing certificate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCertMode("new")}
                        className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          certMode === "new"
                            ? "border-primary bg-primary/5 text-slate-900"
                            : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <Award className="h-4 w-4 shrink-0 text-primary" />
                        <span>Create new certificate</span>
                      </button>
                    </div>

                    {certMode === "existing" ? (
                      <div className="min-w-0 space-y-3">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            Choose Manually Issued Certificate
                          </h3>
                          <p className="text-xs text-slate-500">
                            Select any certificate already issued in Nexora Registry to link it to this enquiry and send it to{" "}
                            <span className="break-all font-mono font-medium text-slate-700">
                              {enquiry.certificate_email || enquiry.email}
                            </span>
                            .
                          </p>
                        </div>

                        <div className="relative">
                          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <Input
                            value={certSearch}
                            onChange={(e) => setCertSearch(e.target.value)}
                            placeholder="Search by cert number (NDS-...), holder name, email, or title..."
                            className="h-11 pl-9 sm:h-9"
                          />
                        </div>

                        <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/60 p-2">
                          {loadingManualCerts ? (
                            <div className="space-y-2 p-1">
                              <Skeleton className="h-14 w-full" />
                              <Skeleton className="h-14 w-full" />
                            </div>
                          ) : (manualCertsData?.certificates ?? []).length === 0 ? (
                            <p className="px-3 py-6 text-center text-xs text-slate-500">
                              No existing certificates matched your search. You can switch to &ldquo;Create new certificate&rdquo; above.
                            </p>
                          ) : (
                            [...(manualCertsData?.certificates ?? [])]
                              .sort((a, b) => {
                                const targetEmail = (enquiry.certificate_email || enquiry.email).toLowerCase();
                                const aMatch = Number(a.holder?.email?.toLowerCase() === targetEmail);
                                const bMatch = Number(b.holder?.email?.toLowerCase() === targetEmail);
                                return bMatch - aMatch;
                              })
                              .map((item) => {
                              const isSelected = selectedExistingCertId === item.id;
                              const isRevoked = item.status === "revoked";
                              const targetEmail = (enquiry.certificate_email || enquiry.email).toLowerCase();
                              const matchesClientEmail =
                                item.holder?.email?.toLowerCase() === targetEmail;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  disabled={isRevoked}
                                  onClick={() => setSelectedExistingCertId(item.id)}
                                  className={`flex w-full min-w-0 flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                                    isSelected
                                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                                      : "border-slate-200 bg-white hover:bg-slate-50"
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-mono text-xs font-semibold text-slate-900">
                                      {item.certificate_number}
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {matchesClientEmail && (
                                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                          Matches Client Email
                                        </span>
                                      )}
                                      <span
                                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                          isRevoked
                                            ? "bg-red-100 text-red-700"
                                            : "bg-emerald-100 text-emerald-700"
                                        }`}
                                      >
                                        {item.status}
                                      </span>
                                    </div>
                                  </div>
                                  <p className="min-w-0 break-words text-sm font-medium text-slate-900">
                                    {item.title}
                                  </p>
                                  <p className="min-w-0 break-all text-xs text-slate-500">
                                    Holder: {item.holder?.name || "—"} ({item.holder?.email || "—"}) · Issued {item.issued_at}
                                  </p>
                                </button>
                              );
                            })
                          )}
                        </div>

                        <Button
                          type="button"
                          disabled={!selectedExistingCertId || attachCertMut.isPending || needsDeliveryEmail}
                          onClick={() => attachCertMut.mutate()}
                          className="h-auto min-h-[44px] w-full whitespace-normal py-2.5 text-center sm:w-auto"
                        >
                          <Send className="mr-1.5 h-4 w-4 shrink-0" />
                          <span className="min-w-0">
                            {attachCertMut.isPending
                              ? "Linking & Sending Certificate..."
                              : `Attach & Send Selected Certificate to ${enquiry.certificate_email || enquiry.email}`}
                          </span>
                        </Button>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          certMut.mutate();
                        }}
                        className="min-w-0 space-y-3"
                      >
                        <div className="space-y-1">
                          <h3 className="text-base font-semibold text-slate-900">New certificate</h3>
                          <p className="break-words text-sm text-slate-700">
                            <span className="font-medium">Holder</span> {enquiry.name}
                          </p>
                        </div>

                        <details className="rounded-md border border-border px-3 py-2 text-sm" open>
                          <summary className="cursor-pointer font-medium">Client enquiry</summary>
                          <p className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-words text-slate-700">
                            {enquiry.message}
                          </p>
                        </details>

                        <CertificateFields value={certFields} onChange={setCertFields} allowCustomType />

                        {canIncludePhoto && (
                          <label className="flex min-h-11 cursor-pointer items-start gap-3 border-t border-border pt-3 text-sm">
                            <input
                              type="checkbox"
                              checked={includePhoto}
                              onChange={(event) => setIncludePhoto(event.target.checked)}
                              aria-describedby="certificate-photo-disclosure"
                              className="mt-0.5 size-4 shrink-0 accent-primary"
                            />
                            <span>
                              <span className="block font-medium">Include uploaded photo</span>
                              <span id="certificate-photo-disclosure" className="mt-1 block text-muted-foreground">
                                The photo appears on this certificate and its verification page.
                              </span>
                            </span>
                          </label>
                        )}

                        <Button
                          type="submit"
                          disabled={certMut.isPending || needsDeliveryEmail}
                          className="h-auto min-h-[44px] w-full whitespace-normal py-2.5 text-center sm:w-auto"
                        >
                          <Award className="mr-1.5 h-4 w-4 shrink-0" />
                          <span className="min-w-0">
                            {certMut.isPending
                              ? "Issuing certificate…"
                              : "Issue and email certificate"}
                          </span>
                        </Button>
                      </form>
                    )}
                  </div>
                )}
              </TabsContent>
            </Tabs>

            <DialogFooter className="mt-4 flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="min-h-[44px] w-full text-red-600 hover:bg-red-50 hover:text-red-700 sm:min-h-0 sm:w-auto"
                disabled={deleting}
                onClick={() => onDelete(enquiry.id)}
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Delete Enquiry
              </Button>
              <Button
                type="button"
                onClick={onClose}
                className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
              >
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
