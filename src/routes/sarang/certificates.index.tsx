import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAdminCertificatePhoto, getCertificates, revokeCertificate } from "@/lib/admin.functions";
import {
  downloadCertificatePdf,
  downloadQrPng,
  verificationUrl,
} from "@/lib/certificate-assets";
import { toast } from "sonner";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MoreHorizontal,
  Eye,
  FileText,
  QrCode,
  Link as LinkIcon,
  Ban,
  Plus,
} from "lucide-react";
import { Pagination } from "@/components/admin/Pagination";

export const Route = createFileRoute("/sarang/certificates/")({
  component: CertificatesPage,
});

function CertificatesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [revokingId, setRevokingId] = useState("");
  const [revokeReason, setRevokeReason] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status]);

  const { data, isLoading } = useQuery({
    queryKey: ["certificates", debouncedSearch, status, page],
    queryFn: () =>
      getCertificates({
        data: { search: debouncedSearch, status, page, pageSize: 10 },
      }),
  });

  const revokeMut = useMutation({
    mutationFn: (vars: { id: string; reason: string }) =>
      revokeCertificate({ data: vars }),
    onSuccess: () => {
      toast.success("Certificate revoked successfully");
      queryClient.invalidateQueries({ queryKey: ["certificates"] });
      setRevokeModalOpen(false);
      setRevokeReason("");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleCopyLink = (token: string) => {
    const url = verificationUrl(token);
    navigator.clipboard.writeText(url);
    toast.success("Verification link copied to clipboard");
  };

  const handleDownloadQr = async (cert: any) => {
    try {
      const url = verificationUrl(cert.verification_token);
      await downloadQrPng(url, `QR-${cert.certificate_number}`);
      toast.success("QR Code downloaded");
    } catch (e) {
      toast.error("Failed to download QR code");
    }
  };

  const handleDownloadPdf = async (cert: any) => {
    try {
      await downloadCertificatePdf({
        certificateNumber: cert.certificate_number,
        holderName: cert.holders?.name ?? 'Certificate Holder',
        title: cert.title,
        program: cert.program,
        duration: cert.internship_period,
        photoUrl: cert.certificate_photo_path
          ? await getAdminCertificatePhoto({ data: { id: cert.id } })
          : null,
        description: cert.description,
        issuedAt: cert.issued_at,
        expiresAt: cert.expires_at,
        organization: cert.organization,
        token: cert.verification_token,
      });
      toast.success("Certificate PDF downloaded");
    } catch (e) {
      toast.error("Failed to download PDF");
    }
  };

  const openRevoke = (id: string) => {
    setRevokingId(id);
    setRevokeReason("");
    setRevokeModalOpen(true);
  };

  const submitRevoke = () => {
    if (revokingId) {
      revokeMut.mutate({ id: revokingId, reason: revokeReason });
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto w-full min-w-0">
      <div className="flex flex-col sm:flex-row flex-wrap justify-between items-start sm:items-center gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Certificates
          </h1>
          <p className="text-slate-500 text-sm">Manage and issue verifiable certificates.</p>
        </div>
        <Button asChild className="w-full sm:w-auto min-h-[44px] sm:min-h-0">
          <Link to="/sarang/certificates/new">
            <Plus className="h-4 w-4 mr-2" aria-hidden="true" />
            New Certificate
          </Link>
        </Button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden min-w-0">
        <div
          role="search"
          aria-label="Filter certificates"
          className="p-3 sm:p-4 border-b border-slate-200 flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4 justify-between items-stretch sm:items-center bg-slate-50/50"
        >
          <div className="w-full sm:w-72 min-w-0">
            <Input
              placeholder="Search by number or title..."
              aria-label="Search certificates by number or title"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-white h-11 sm:h-9"
            />
          </div>
          <div className="w-full sm:w-48 min-w-0">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger
                aria-label="Filter by certificate status"
                className="bg-white h-11 sm:h-9 text-base sm:text-sm"
              >
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="valid">Valid</SelectItem>
                <SelectItem value="revoked">Revoked</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Mobile Card Rows */}
        <div className="md:hidden divide-y divide-slate-200">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-5 w-3/4" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-11 flex-1" />
                  <Skeleton className="h-11 w-20" />
                  <Skeleton className="h-11 w-11" />
                </div>
              </div>
            ))
          ) : data?.rows.length === 0 ? (
            <div className="py-12 px-4 text-center text-sm text-slate-500">
              No certificates found.
            </div>
          ) : (
            data?.rows.map((cert) => (
              <div key={cert.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <span className="font-mono text-xs font-medium text-slate-500 break-all pt-0.5">
                    {cert.certificate_number}
                  </span>
                  <Badge
                    variant="secondary"
                    className={
                      cert.status === "valid"
                        ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-transparent shrink-0"
                        : "bg-red-100 text-red-700 hover:bg-red-100 border-transparent shrink-0"
                    }
                  >
                    {cert.status}
                  </Badge>
                </div>

                <Link
                  to="/sarang/certificates/$id"
                  params={{ id: cert.id }}
                  className="block font-semibold text-slate-900 hover:text-primary transition-colors leading-snug break-words"
                >
                  {cert.title}
                </Link>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="block text-slate-400">Holder</span>
                    <span className="font-medium text-slate-700 break-words">
                      {cert.holders?.name ?? "—"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-slate-400">Issued</span>
                    <span className="font-medium text-slate-700">
                      {format(new Date(cert.issued_at), "MMM d, yyyy")}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="min-h-[44px] flex-1 min-w-[96px]"
                  >
                    <Link to="/sarang/certificates/$id" params={{ id: cert.id }}>
                      <Eye className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      Details
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownloadPdf(cert)}
                    className="min-h-[44px] flex-1 min-w-[76px]"
                  >
                    <FileText className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownloadQr(cert)}
                    className="min-h-[44px] flex-1 min-w-[72px]"
                  >
                    <QrCode className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    QR
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-11 w-11 shrink-0"
                        aria-label={`More actions for ${cert.certificate_number}`}
                      >
                        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleCopyLink(cert.verification_token)}>
                        <LinkIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                        Copy Verify Link
                      </DropdownMenuItem>
                      {cert.status === "valid" && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => openRevoke(cert.id)}
                          >
                            <Ban className="mr-2 h-4 w-4" aria-hidden="true" />
                            Revoke Certificate
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block">
          <div
            tabIndex={0}
            role="region"
            aria-label="Certificates table"
            className="overflow-x-auto"
          >
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead>Certificate #</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Holder</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <Skeleton className="h-4 w-24" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-40" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-32" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-24" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-6 w-16 rounded-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-8 w-8 rounded-md" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : data?.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                      No certificates found.
                    </TableCell>
                  </TableRow>
                ) : (
                  data?.rows.map((cert) => (
                    <TableRow key={cert.id}>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {cert.certificate_number}
                      </TableCell>
                      <TableCell className="font-medium text-slate-900">{cert.title}</TableCell>
                      <TableCell className="text-slate-700">{cert.holders?.name ?? "—"}</TableCell>
                      <TableCell className="text-slate-600 whitespace-nowrap">
                        {format(new Date(cert.issued_at), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={
                            cert.status === "valid"
                              ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-transparent"
                              : "bg-red-100 text-red-700 hover:bg-red-100 border-transparent"
                          }
                        >
                          {cert.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to="/sarang/certificates/$id" params={{ id: cert.id }}>
                                <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
                                View Details
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleDownloadPdf(cert)}>
                              <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                              Download PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownloadQr(cert)}>
                              <QrCode className="mr-2 h-4 w-4" aria-hidden="true" />
                              Download QR
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleCopyLink(cert.verification_token)}
                            >
                              <LinkIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                              Copy Verify Link
                            </DropdownMenuItem>
                            {cert.status === "valid" && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-red-600 focus:text-red-600"
                                  onClick={() => openRevoke(cert.id)}
                                >
                                  <Ban className="mr-2 h-4 w-4" aria-hidden="true" />
                                  Revoke Certificate
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {!isLoading && data && (
          <div className="border-t border-slate-100 px-2 sm:px-4 [&>div]:flex-col [&>div]:gap-3 sm:[&>div]:flex-row sm:[&>div]:items-center [&>div>div:last-child]:flex-wrap [&>div>div:last-child]:justify-center [&>div>div:last-child]:gap-2 [&>div>div:last-child]:space-x-0">
            <Pagination page={page} pageSize={10} total={data.total} onPageChange={setPage} />
          </div>
        )}
      </div>

      <Dialog open={revokeModalOpen} onOpenChange={setRevokeModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[425px] rounded-lg">
          <DialogHeader>
            <DialogTitle>Revoke Certificate</DialogTitle>
            <DialogDescription>
              This action will mark the certificate as invalid in the public verification portal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reason">Reason (Optional)</Label>
              <Textarea
                id="reason"
                placeholder="Brief reason for revocation..."
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setRevokeModalOpen(false)}
              className="min-h-[44px] sm:min-h-0"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={submitRevoke}
              disabled={revokeMut.isPending}
              className="min-h-[44px] sm:min-h-0"
            >
              {revokeMut.isPending ? "Revoking..." : "Confirm Revoke"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
