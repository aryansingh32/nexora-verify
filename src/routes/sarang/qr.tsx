import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getCertificates, regenerateToken } from "@/lib/admin.functions";
import { verificationUrl, downloadQrPng } from "@/lib/certificate-assets";
import { toast } from "sonner";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Pagination } from "@/components/admin/Pagination";
import { Copy, Download, RefreshCw, Eye } from "lucide-react";

export const Route = createFileRoute("/sarang/qr")({
  component: QrManagementPage,
});

function QrManagementPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenId, setRegenId] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const { data, isLoading } = useQuery({
    queryKey: ["certificates-qr", debouncedSearch, page],
    queryFn: () =>
      getCertificates({
        data: { search: debouncedSearch, status: "all", page, pageSize: 10 },
      }),
  });

  const regenMut = useMutation({
    mutationFn: (vars: { id: string }) => regenerateToken({ data: vars }),
    onSuccess: () => {
      toast.success("Token regenerated successfully");
      queryClient.invalidateQueries({ queryKey: ["certificates-qr"] });
      setRegenModalOpen(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleCopyLink = (token: string) => {
    navigator.clipboard.writeText(verificationUrl(token));
    toast.success("Link copied");
  };

  const handleDownload = async (cert: any) => {
    try {
      await downloadQrPng(
        verificationUrl(cert.verification_token),
        `QR-${cert.certificate_number}`
      );
      toast.success("Downloaded");
    } catch (err) {
      toast.error("Failed to download QR");
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto w-full min-w-0">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          QR Codes &amp; Links
        </h1>
        <p className="text-slate-500 text-sm">
          Manage verification tokens and download QR codes in bulk.
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden min-w-0">
        <div
          role="search"
          aria-label="Search QR codes"
          className="p-3 sm:p-4 border-b border-slate-200 bg-slate-50/50"
        >
          <Input
            placeholder="Search by certificate number..."
            aria-label="Search by certificate number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-96 bg-white h-11 sm:h-9"
          />
        </div>

        {/* Mobile Card Rows */}
        <div className="md:hidden divide-y divide-slate-200">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 space-y-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-10 w-full" />
                <div className="grid grid-cols-2 gap-2">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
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
                <div className="min-w-0">
                  <div className="font-mono text-sm font-semibold text-slate-900 break-all">
                    {cert.certificate_number}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Token issued:{" "}
                    {cert.token_issued_at
                      ? format(new Date(cert.token_issued_at), "MMM d, yyyy")
                      : "—"}
                  </div>
                </div>

                <div className="rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1.5 min-w-0">
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Token Snippet
                  </span>
                  <span className="font-mono text-xs text-slate-600 break-all">
                    {cert.verification_token.substring(0, 12)}...
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] justify-center"
                    onClick={() => handleCopyLink(cert.verification_token)}
                  >
                    <Copy className="h-4 w-4 mr-1.5" aria-hidden="true" />
                    Copy Link
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] justify-center"
                    onClick={() => handleDownload(cert)}
                  >
                    <Download className="h-4 w-4 mr-1.5" aria-hidden="true" />
                    Download QR
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] justify-center text-amber-600 border-amber-200 hover:text-amber-700 hover:bg-amber-50"
                    onClick={() => {
                      setRegenId(cert.id);
                      setRegenModalOpen(true);
                    }}
                  >
                    <RefreshCw className="h-4 w-4 mr-1.5" aria-hidden="true" />
                    Regenerate
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] justify-center"
                    asChild
                  >
                    <Link to="/sarang/certificates/$id" params={{ id: cert.id }}>
                      <Eye className="h-4 w-4 mr-1.5" aria-hidden="true" />
                      Details
                    </Link>
                  </Button>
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
            aria-label="QR codes and verification links table"
            className="overflow-x-auto"
          >
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead>Certificate #</TableHead>
                  <TableHead>Token Snippet</TableHead>
                  <TableHead>Token Issued</TableHead>
                  <TableHead>Actions</TableHead>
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
                        <Skeleton className="h-4 w-32" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-24" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-8 w-40" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : data?.rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-32 text-center text-slate-500">
                      No certificates found.
                    </TableCell>
                  </TableRow>
                ) : (
                  data?.rows.map((cert) => (
                    <TableRow key={cert.id}>
                      <TableCell className="font-mono text-sm font-medium">
                        {cert.certificate_number}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {cert.verification_token.substring(0, 12)}...
                      </TableCell>
                      <TableCell className="text-slate-600 text-sm whitespace-nowrap">
                        {cert.token_issued_at
                          ? format(new Date(cert.token_issued_at), "MMM d, yyyy")
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyLink(cert.verification_token)}
                            title="Copy Link"
                            aria-label={`Copy verification link for ${cert.certificate_number}`}
                          >
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDownload(cert)}
                            title="Download QR"
                            aria-label={`Download QR code for ${cert.certificate_number}`}
                          >
                            <Download className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                            onClick={() => {
                              setRegenId(cert.id);
                              setRegenModalOpen(true);
                            }}
                            title="Regenerate Token"
                            aria-label={`Regenerate token for ${cert.certificate_number}`}
                          >
                            <RefreshCw className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            asChild
                            title="View Details"
                            aria-label={`View details for ${cert.certificate_number}`}
                          >
                            <Link to="/sarang/certificates/$id" params={{ id: cert.id }}>
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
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

      <Dialog open={regenModalOpen} onOpenChange={setRegenModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[425px] rounded-lg">
          <DialogHeader>
            <DialogTitle>Regenerate QR Token</DialogTitle>
            <DialogDescription>
              Are you sure you want to regenerate the verification token? Existing QR codes and
              links for this certificate will become invalid immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setRegenModalOpen(false)}
              className="min-h-[44px] sm:min-h-0"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => regenMut.mutate({ id: regenId })}
              disabled={regenMut.isPending}
              className="min-h-[44px] sm:min-h-0"
            >
              Regenerate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
