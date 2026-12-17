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
  Mail,
  MessageSquare,
  QrCode,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  deleteEnquiry,
  getAdminEnquiryDetail,
  getEnquiries,
  issueEnquiryCertificate,
  markEnquiryCertificateSent,
  sendAdminEnquiryMessage,
  setEnquiryFee,
  setEnquiryStage,
  verifyEnquiryPayment,
} from "@/lib/admin.functions";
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
  verification_token: string;
  status: string;
  issued_at: string;
}

interface EnquiryRow {
  id: string;
  name: string;
  company: string | null;
  email: string;
  phone: string | null;
  service: string | null;
  budget: string | null;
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
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Enquiries &amp; Client Support
          </h1>
          <p className="text-sm text-slate-600">
            Manage client messages, enable UPI fee QR codes, verify UTR references, and issue certificates.
          </p>
        </div>
        {data && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700">
            <Inbox className="h-4 w-4 text-primary" />
            <span>{data.total} total</span>
          </div>
        )}
      </div>

      {data && data.schemaReady === false && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Database schema upgrade pending:</strong> Run{" "}
          <code className="font-mono">supabase/migrations/20261217234000_user_enquiries_chat_payment.sql</code>{" "}
          in your Supabase SQL Editor to enable chat, fee QR billing, UTR verification, and certificate linking.
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-96">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search name, email, company, service, or message..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-white pl-9"
            />
          </div>
          <select
            aria-label="Filter enquiries by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-primary/30"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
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
                        <div className="mt-0.5 text-xs text-slate-600">{row.email}</div>
                        {row.phone && (
                          <div className="text-xs text-slate-500">{row.phone}</div>
                        )}
                      </TableCell>
                      <TableCell className="align-top space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="font-normal">
                            {row.service || "General"}
                          </Badge>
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
                          <div className="font-mono text-[11px] text-slate-700">
                            UTR: {row.utr_number}
                          </div>
                        )}
                        {row.certificate && (
                          <div className="font-mono text-[11px] font-medium text-emerald-700">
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
          <Pagination
            page={page}
            pageSize={15}
            total={data.total}
            onPageChange={setPage}
          />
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

  // Chat state
  const [replyBody, setReplyBody] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Fee & QR state
  const [feeAmount, setFeeAmount] = useState("");
  const [upiId, setUpiId] = useState("");
  const [customQrUrl, setCustomQrUrl] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [failureReason, setFailureReason] = useState("");

  // Certificate state
  const [certTitle, setCertTitle] = useState("");
  const [certType, setCertType] = useState("Training");
  const [certProgram, setCertProgram] = useState("");
  const [certDescription, setCertDescription] = useState("");
  const [issuedResult, setIssuedResult] = useState<{
    verifyUrl: string;
    mailtoUrl: string;
    emailSent: boolean;
    deliveryEmail: string;
  } | null>(null);

  useEffect(() => {
    if (!enquiry) return;
    const savedUpi =
      typeof window !== "undefined" ? window.localStorage.getItem(ADMIN_UPI_STORAGE_KEY) || "" : "";
    setFeeAmount(enquiry.fee_amount != null ? String(enquiry.fee_amount) : "");
    setUpiId(enquiry.upi_id || savedUpi);
    setCustomQrUrl(enquiry.custom_qr_url || "");
    setPaymentNote(enquiry.payment_note || enquiry.service || "");
    setFailureReason(enquiry.payment_failure_reason || "");
    setCertTitle(enquiry.service ? `${enquiry.service} Completion` : "Project & Advisory Certification");
    setCertType(enquiry.service?.toLowerCase().includes("startup") ? "Training" : "Completion");
    setCertProgram(enquiry.service || "");
    setCertDescription("");
    setIssuedResult(null);
  }, [enquiry?.id]);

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
      const amount = clearFee ? 0 : feeAmount.trim() ? Number(feeAmount) : 0;
      const effectiveUpi = upiId.trim();
      const effectiveQr = customQrUrl.trim();
      if (!clearFee && (Number.isNaN(amount) || amount < 0)) {
        throw new Error("Enter a valid non-negative INR fee.");
      }
      if (!clearFee && amount <= 0 && !effectiveQr) {
        throw new Error("Enter a fee amount greater than 0, or upload a custom QR image from gallery.");
      }
      if (!clearFee && !effectiveQr && effectiveUpi.length < 3) {
        throw new Error("Enter a valid UPI ID or upload a custom QR image from gallery.");
      }
      if (!clearFee && effectiveUpi && typeof window !== "undefined") {
        window.localStorage.setItem(ADMIN_UPI_STORAGE_KEY, effectiveUpi);
      }
      return setEnquiryFee({
        data: {
          id: enquiry!.id,
          feeAmount: amount,
          upiId: effectiveUpi,
          customQrUrl: effectiveQr,
          paymentNote: paymentNote.trim(),
        },
      });
    },
    onSuccess: (_, clearFee) => {
      toast.success(clearFee ? "Payment cleared" : "Custom payment & QR saved in My Enquiries");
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

  const certMut = useMutation({
    mutationFn: () =>
      issueEnquiryCertificate({
        data: {
          id: enquiry!.id,
          title: certTitle.trim(),
          certType: certType.trim() || "Completion",
          program: certProgram.trim(),
          description: certDescription.trim(),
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        {isLoading || !enquiry ? (
          <div className="space-y-4 py-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                <DialogTitle className="text-xl">{enquiry.name}</DialogTitle>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASSES[statusMeta.tone]}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <DialogDescription>
                Received {format(new Date(enquiry.created_at), "PPP 'at' p")} ·{" "}
                {enquiry.service || "General Enquiry"}
              </DialogDescription>
            </DialogHeader>

            <Tabs defaultValue="chat" className="mt-2">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="chat" className="gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Overview &amp; Chat ({messages.length})</span>
                </TabsTrigger>
                <TabsTrigger value="payment" className="gap-1.5">
                  <QrCode className="h-3.5 w-3.5" />
                  <span>Fee &amp; UTR Verify</span>
                </TabsTrigger>
                <TabsTrigger value="certificate" className="gap-1.5">
                  <Award className="h-3.5 w-3.5" />
                  <span>Certificate &amp; Mail</span>
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Overview & Support Chat */}
              <TabsContent value="chat" className="space-y-4 pt-2">
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm sm:grid-cols-2">
                  <div>
                    <span className="block text-xs text-slate-500">Account Email</span>
                    <span className="font-medium break-all text-slate-900">{enquiry.email}</span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Phone / Organization</span>
                    <span className="font-medium text-slate-900">
                      {enquiry.phone || "—"} {enquiry.company ? `· ${enquiry.company}` : ""}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="block text-xs text-slate-500">Original Enquiry Message</span>
                    <p className="mt-1 whitespace-pre-wrap text-slate-800">{enquiry.message}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 sm:col-span-2">
                    <span className="text-xs font-medium text-slate-600">
                      Workflow Stage Controls
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={enquiry.status === "in_review" ? "default" : "outline"}
                        disabled={stageMut.isPending}
                        onClick={() => stageMut.mutate("in_review")}
                      >
                        In Review
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={enquiry.status === "training" ? "default" : "outline"}
                        disabled={stageMut.isPending}
                        onClick={() => stageMut.mutate("training")}
                      >
                        <GraduationCap className="mr-1.5 h-3.5 w-3.5" />
                        {enquiry.status === "training" ? "Training Active" : "Move to Training"}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white">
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
                            className={`flex flex-col ${isAdmin ? "items-end" : "items-start"}`}
                          >
                            <div
                              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm ${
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
                              <p className="whitespace-pre-wrap break-words">{m.body}</p>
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
                      className="flex-1"
                    />
                    <Button
                      type="submit"
                      disabled={replyMut.isPending || !replyBody.trim()}
                      className="min-h-[40px] shrink-0"
                    >
                      <Send className="mr-1.5 h-4 w-4" />
                      {replyMut.isPending ? "Sending..." : "Send Reply"}
                    </Button>
                  </form>
                </div>
              </TabsContent>

              {/* Tab 2: Fee QR Configuration & UTR Verification */}
              <TabsContent value="payment" className="space-y-5 pt-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Configure Service Fee &amp; UPI QR Code
                      </h3>
                      <p className="text-xs text-slate-600">
                        Setting a fee above INR 0 displays a live UPI QR code and UTR submission form inside the client&apos;s My Enquiries page.
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASSES[paymentMeta.tone]}`}
                    >
                      {paymentMeta.label}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="admin-fee-amount">Fee Amount (INR)</Label>
                      <div className="relative">
                        <IndianRupee className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          id="admin-fee-amount"
                          type="number"
                          min="0"
                          step="1"
                          value={feeAmount}
                          onChange={(e) => setFeeAmount(e.target.value)}
                          placeholder="e.g. 2500"
                          className="bg-white pl-9 font-mono"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="admin-upi-id">Receiving UPI ID (optional if uploading QR)</Label>
                      <Input
                        id="admin-upi-id"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="nexoradigital@okicici"
                        className="bg-white font-mono"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="admin-payment-note">Payment Description / Note</Label>
                      <Input
                        id="admin-payment-note"
                        value={paymentNote}
                        onChange={(e) => setPaymentNote(e.target.value)}
                        placeholder="Startup Mentorship & Certification Fee"
                        className="bg-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <QrUploadField
                        idPrefix="admin-enq-qr"
                        customQrUrl={customQrUrl}
                        onCustomQrChange={setCustomQrUrl}
                        upiId={upiId}
                        amount={feeAmount ? Number(feeAmount) : null}
                        note={paymentNote || enquiry.service}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={feeMut.isPending}
                      onClick={() => feeMut.mutate(false)}
                    >
                      <QrCode className="mr-1.5 h-4 w-4" />
                      Save Custom Fee &amp; Enable QR
                    </Button>
                    {(Boolean(enquiry.fee_amount && enquiry.fee_amount > 0) ||
                      Boolean(enquiry.custom_qr_url)) && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={feeMut.isPending}
                        onClick={() => feeMut.mutate(true)}
                      >
                        Clear Payment
                      </Button>
                    )}
                  </div>
                </div>

                {/* UTR Review Section */}
                <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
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
                        <div>
                          <span className="text-xs text-slate-500">Client Submitted UTR: </span>
                          <code className="font-mono text-base font-bold text-slate-900">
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
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          className="bg-emerald-600 text-white hover:bg-emerald-700"
                          disabled={verifyMut.isPending}
                          onClick={() => verifyMut.mutate(true)}
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          Verify Payment (Success)
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="border-red-200 text-red-700 hover:bg-red-50"
                          disabled={verifyMut.isPending}
                          onClick={() => verifyMut.mutate(false)}
                        >
                          <XCircle className="mr-1.5 h-4 w-4" />
                          Mark Failed
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 3: Certificate Delivery Email & Issuance */}
              <TabsContent value="certificate" className="space-y-4 pt-2">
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
                  <div>
                    <p className="font-semibold">
                      Certificate Delivery Email:{" "}
                      <code className="font-mono">
                        {enquiry.certificate_email || enquiry.email}
                      </code>
                    </p>
                    <p className="mt-0.5 text-xs">
                      {enquiry.certificate_email_verified
                        ? "Double-verified by the client inside My Enquiries."
                        : "Client has not yet completed double-entry verification — defaulting to their signup email."}
                    </p>
                  </div>
                </div>

                {enquiry.status === "verified" && !certificate && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950">
                    <span>
                      Payment verified — advance this client to the <strong>Training</strong> stage before issuing certification.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      disabled={stageMut.isPending}
                      onClick={() => stageMut.mutate("training")}
                    >
                      <GraduationCap className="mr-1.5 h-4 w-4" />
                      Start Training Stage
                    </Button>
                  </div>
                )}

                {certificate || issuedResult ? (
                  <div className="rounded-lg border border-emerald-200 bg-white p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {certificate?.title || certTitle}
                        </p>
                        {certificate && (
                          <p className="font-mono text-xs text-slate-600">
                            {certificate.certificate_number} · Issued {certificate.issued_at}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-slate-600">
                          {enquiry.certificate_sent_at || issuedResult?.emailSent
                            ? `Sent to ${issuedResult?.deliveryEmail || enquiry.certificate_email || enquiry.email}`
                            : "Certificate generated and live in My Enquiries. Email relay is optional below."}
                        </p>
                      </div>
                      {(certificate?.verification_token || issuedResult?.verifyUrl) && (
                        <Button asChild size="sm" variant="outline">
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
                    </div>

                    {issuedResult && !issuedResult.emailSent && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                        <Button asChild size="sm">
                          <a
                            href={issuedResult.mailtoUrl}
                            onClick={() => markSentMut.mutate()}
                          >
                            <Mail className="mr-1.5 h-3.5 w-3.5" />
                            Send Certificate via Mail App &amp; Mark Sent
                          </a>
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      certMut.mutate();
                    }}
                    className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
                  >
                    <h3 className="text-sm font-semibold text-slate-900">
                      Issue Official Verifiable Certificate
                    </h3>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="cert-title">Certificate Title</Label>
                        <Input
                          id="cert-title"
                          required
                          value={certTitle}
                          onChange={(e) => setCertTitle(e.target.value)}
                          placeholder="Startup & Entrepreneurial Training Completion"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="cert-type">Credential Type</Label>
                        <Input
                          id="cert-type"
                          required
                          value={certType}
                          onChange={(e) => setCertType(e.target.value)}
                          placeholder="Training / Internship / Completion"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="cert-program">Program / Service</Label>
                        <Input
                          id="cert-program"
                          value={certProgram}
                          onChange={(e) => setCertProgram(e.target.value)}
                          placeholder="Startup & Entrepreneurial Support"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="cert-desc">Notes / Achievements (optional)</Label>
                        <Textarea
                          id="cert-desc"
                          rows={2}
                          value={certDescription}
                          onChange={(e) => setCertDescription(e.target.value)}
                          placeholder="Completed entrepreneurship architecture & deployment workshop..."
                        />
                      </div>
                    </div>

                    <Button type="submit" disabled={certMut.isPending}>
                      <Award className="mr-1.5 h-4 w-4" />
                      {certMut.isPending
                        ? "Issuing Certificate..."
                        : `Issue & Mail Certificate to ${enquiry.certificate_email || enquiry.email}`}
                    </Button>
                  </form>
                )}
              </TabsContent>
            </Tabs>

            <DialogFooter className="mt-4 gap-2 border-t border-slate-200 pt-4 sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                disabled={deleting}
                onClick={() => onDelete(enquiry.id)}
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Delete Enquiry
              </Button>
              <Button type="button" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
