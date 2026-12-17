import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit,
  Eye,
  EyeOff,
  GraduationCap,
  IndianRupee,
  Layers,
  Plus,
  QrCode,
  Trash2,
} from "lucide-react";
import { QrUploadField } from "@/components/admin/QrUploadField";
import { StartupCatalogManager } from "@/components/admin/StartupCatalogManager";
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
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatInr } from "@/lib/enquiry-status";
import {
  deleteServiceItem,
  getAdminServicesCatalog,
  toggleServiceAutoPayment,
  upsertServiceItem,
  type CatalogService,
} from "@/lib/services.functions";

export const Route = createFileRoute("/sarang/services")({
  component: AdminServicesPage,
});

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

interface EditorState {
  id?: string;
  slug: string;
  title: string;
  summary: string;
  solves: string;
  deliverablesText: string;
  tagsText: string;
  feeAmount: string;
  upiId: string;
  customQrUrl: string;
  paymentNote: string;
  autoPaymentEnabled: boolean;
  isActive: boolean;
  sortOrder: string;
}

const EMPTY_EDITOR: EditorState = {
  slug: "",
  title: "",
  summary: "",
  solves: "",
  deliverablesText: "",
  tagsText: "",
  feeAmount: "",
  upiId: "",
  customQrUrl: "",
  paymentNote: "",
  autoPaymentEnabled: false,
  isActive: true,
  sortOrder: "10",
};

function toEditorState(service: CatalogService): EditorState {
  return {
    ...(service.id ? { id: service.id } : {}),
    slug: service.slug,
    title: service.title,
    summary: service.summary,
    solves: service.solves,
    deliverablesText: service.deliverables.join("\n"),
    tagsText: service.tags.join(", "),
    feeAmount: service.default_fee_amount != null ? String(service.default_fee_amount) : "",
    upiId: service.upi_id ?? "",
    customQrUrl: service.custom_qr_url ?? "",
    paymentNote: service.payment_note ?? "",
    autoPaymentEnabled: Boolean(service.auto_payment_enabled),
    isActive: service.is_active,
    sortOrder: String(service.sort_order),
  };
}

function AdminServicesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<EditorState | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-services"],
    queryFn: () => getAdminServicesCatalog(),
  });

  const saveMut = useMutation({
    mutationFn: async (state: EditorState) => {
      const feeNum = state.feeAmount.trim() ? Number(state.feeAmount) : null;
      if (feeNum != null && (Number.isNaN(feeNum) || feeNum < 0)) {
        throw new Error("Enter a valid non-negative INR fee.");
      }
      const slug = slugifyTitle(state.slug || state.title);
      if (slug.length < 2) {
        throw new Error("Enter a valid service name or URL slug.");
      }
      return upsertServiceItem({
        data: {
          ...(state.id ? { id: state.id } : {}),
          slug,
          title: state.title.trim(),
          summary: state.summary.trim(),
          solves: state.solves.trim(),
          deliverables: state.deliverablesText
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean),
          tags: state.tagsText
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean),
          useCases: [],
          defaultFeeAmount: feeNum,
          upiId: state.upiId.trim(),
          customQrUrl: state.customQrUrl.trim(),
          paymentNote: state.paymentNote.trim(),
          autoPaymentEnabled: state.autoPaymentEnabled,
          isActive: state.isActive,
          sortOrder: Number.parseInt(state.sortOrder, 10) || 10,
        },
      });
    },
    onSuccess: () => {
      toast.success("Service & payment QR saved");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
      queryClient.invalidateQueries({ queryKey: ["public-services-catalog"] });
    },
    onError: (err: Error) => toast.error(err.message || "Could not save service"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteServiceItem({ data: { id } }),
    onSuccess: () => {
      toast.success("Service removed");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
      queryClient.invalidateQueries({ queryKey: ["public-services-catalog"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleAutoPayMut = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      toggleServiceAutoPayment({ data: { id, enabled } }),
    onSuccess: (res) => {
      toast.success(
        res.service.auto_payment_enabled
          ? `Auto Payment enabled for ${res.service.title}`
          : `Auto Payment disabled for ${res.service.title}`,
      );
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
      queryClient.invalidateQueries({ queryKey: ["public-services-catalog"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function openNew() {
    setSlugEdited(false);
    const nextOrder = (data?.services.length ?? 9) + 1;
    setEditing({ ...EMPTY_EDITOR, sortOrder: String(nextOrder) });
  }

  function openEdit(service: CatalogService) {
    setSlugEdited(true);
    setEditing(toEditorState(service));
  }

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-4 p-1 sm:space-y-6 sm:p-4 lg:p-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Services, Courses &amp; Payment QRs
        </h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Manage services, custom UPI/gallery QR codes, and per-branch fees for Startup &amp; Entrepreneurial programs.
        </p>
      </div>

      <Tabs defaultValue="services" className="min-w-0 space-y-4 sm:space-y-5">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1 sm:inline-flex sm:w-auto">
          <TabsTrigger
            value="services"
            className="min-h-[42px] min-w-0 gap-1.5 px-2 py-2 text-center text-xs leading-tight whitespace-normal sm:min-h-[36px] sm:px-3 sm:py-1.5 sm:text-sm sm:whitespace-nowrap"
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Services &amp; QRs</span>
            <span className="hidden sm:inline">Services &amp; Payment QRs</span>
          </TabsTrigger>
          <TabsTrigger
            value="courses"
            className="min-h-[42px] min-w-0 gap-1.5 px-2 py-2 text-center text-xs leading-tight whitespace-normal sm:min-h-[36px] sm:px-3 sm:py-1.5 sm:text-sm sm:whitespace-nowrap"
          >
            <GraduationCap className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Courses &amp; Fees</span>
            <span className="hidden sm:inline">Startup Courses &amp; Branch Fees</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="services" className="min-w-0 space-y-4 sm:space-y-5">
          <div className="flex justify-end">
            <Button onClick={openNew} className="min-h-[44px] w-full sm:w-auto">
              <Plus className="mr-1.5 h-4 w-4" />
              Add Custom Service
            </Button>
          </div>

          {data && !data.schemaReady && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <strong>Database migration required:</strong> Run{" "}
              <code className="break-all font-mono text-xs sm:text-sm">
                supabase/migrations/20261217235500_services_and_custom_qr.sql
              </code>{" "}
              in your Supabase SQL Editor to persist custom services and QR codes across the site.
            </div>
          )}

          {/* Mobile Service Cards */}
          <div className="space-y-3 md:hidden">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-14 w-full rounded-md" />
                  <Skeleton className="h-11 w-full rounded-md" />
                </div>
              ))
            ) : (data?.services ?? []).length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-500 shadow-sm">
                No services configured yet.
              </div>
            ) : (
              (data?.services ?? []).map((service) => (
                <div
                  key={service.slug}
                  onClick={() => openEdit(service)}
                  className="cursor-pointer space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="mr-1.5 font-mono text-xs text-slate-400">
                        #{service.sort_order}
                      </span>
                      <span className="font-semibold text-slate-900 break-words">
                        {service.title}
                      </span>
                    </div>
                    <Badge variant={service.is_active ? "default" : "secondary"} className="shrink-0">
                      {service.is_active ? (
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3 w-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="h-3 w-3" /> Hidden
                        </span>
                      )}
                    </Badge>
                  </div>

                  {service.summary && (
                    <p className="line-clamp-2 break-words text-xs text-slate-600">
                      {service.summary}
                    </p>
                  )}

                  <div className="flex items-center gap-3 rounded-md border border-slate-100 bg-slate-50/80 p-2.5">
                    {service.custom_qr_url ? (
                      <img
                        src={service.custom_qr_url}
                        alt={`QR for ${service.title}`}
                        className="h-11 w-11 shrink-0 rounded border border-slate-200 bg-white object-contain p-0.5"
                      />
                    ) : service.upi_id ? (
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-primary">
                        <QrCode className="h-5 w-5" />
                      </span>
                    ) : (
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-slate-300">
                        <QrCode className="h-5 w-5" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                      <div className="font-mono text-sm font-semibold text-slate-900">
                        {service.default_fee_amount && service.default_fee_amount > 0 ? (
                          <span className="inline-flex items-center gap-0.5">
                            <IndianRupee className="h-3.5 w-3.5 text-primary" />
                            {Number(service.default_fee_amount).toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-xs font-sans font-normal text-slate-400">
                            Open / Set later
                          </span>
                        )}
                      </div>
                      {service.custom_qr_url && (
                        <span className="block font-medium text-emerald-700">
                          Custom QR attached
                        </span>
                      )}
                      {service.upi_id ? (
                        <code className="block break-all font-mono text-[11px] text-slate-600">
                          {service.upi_id}
                        </code>
                      ) : !service.custom_qr_url ? (
                        <span className="block text-slate-400">No QR / UPI configured</span>
                      ) : null}
                    </div>
                  </div>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-3 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block font-medium text-slate-800">Auto Payment</span>
                      <span className="block text-[11px] text-slate-500">
                        {service.auto_payment_enabled
                          ? "Enabled — shows QR right after enquiry"
                          : "Disabled — admin review before QR"}
                      </span>
                    </div>
                    <Switch
                      aria-label={`Toggle Auto Payment for ${service.title}`}
                      checked={Boolean(service.auto_payment_enabled)}
                      disabled={toggleAutoPayMut.isPending}
                      onCheckedChange={(checked) => {
                        if (!service.id) {
                          toast.info("Open Edit & QR and save this service once to persist Auto Payment.");
                          return;
                        }
                        toggleAutoPayMut.mutate({ id: service.id, enabled: checked });
                      }}
                      className="shrink-0"
                    />
                  </div>

                  <div onClick={(e) => e.stopPropagation()}>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEdit(service)}
                      className="min-h-[44px] w-full justify-center"
                    >
                      <Edit className="mr-1.5 h-4 w-4" />
                      Edit &amp; QR
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Service Name &amp; Summary</TableHead>
                    <TableHead>Default Fee</TableHead>
                    <TableHead>UPI / Custom QR</TableHead>
                    <TableHead>Auto Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Configure</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell><Skeleton className="h-4 w-6" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-56" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-10 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="ml-auto h-8 w-24" /></TableCell>
                      </TableRow>
                    ))
                  ) : (
                    (data?.services ?? []).map((service) => (
                      <TableRow
                        key={service.slug}
                        className="cursor-pointer hover:bg-slate-50/70"
                        onClick={() => openEdit(service)}
                      >
                        <TableCell className="font-mono text-xs text-slate-500">
                          {service.sort_order}
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold text-slate-900">{service.title}</div>
                          {service.summary && (
                            <p className="mt-0.5 max-w-md line-clamp-1 text-xs text-slate-500">
                              {service.summary}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-sm font-medium text-slate-800">
                          {service.default_fee_amount && service.default_fee_amount > 0 ? (
                            <span className="inline-flex items-center gap-0.5">
                              <IndianRupee className="h-3.5 w-3.5 text-primary" />
                              {Number(service.default_fee_amount).toLocaleString("en-IN")}
                            </span>
                          ) : (
                            <span className="text-xs font-sans text-slate-400">Open / Set later</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            {service.custom_qr_url ? (
                              <img
                                src={service.custom_qr_url}
                                alt={`QR for ${service.title}`}
                                className="h-10 w-10 shrink-0 rounded border border-slate-200 bg-white object-contain p-0.5"
                              />
                            ) : service.upi_id ? (
                              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-primary">
                                <QrCode className="h-5 w-5" />
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">None</span>
                            )}
                            <div className="min-w-0 text-xs">
                              {service.custom_qr_url && (
                                <span className="block font-medium text-emerald-700">
                                  Custom QR attached
                                </span>
                              )}
                              {service.upi_id && (
                                <code className="break-all font-mono text-[11px] text-slate-600">
                                  {service.upi_id}
                                </code>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-2">
                            <Switch
                              aria-label={`Toggle Auto Payment for ${service.title}`}
                              checked={Boolean(service.auto_payment_enabled)}
                              disabled={toggleAutoPayMut.isPending}
                              onCheckedChange={(checked) => {
                                if (!service.id) {
                                  toast.info("Click Edit & QR and save once before toggling Auto Payment.");
                                  return;
                                }
                                toggleAutoPayMut.mutate({ id: service.id, enabled: checked });
                              }}
                            />
                            <span
                              className={`text-xs font-medium ${
                                service.auto_payment_enabled ? "text-emerald-700" : "text-slate-400"
                              }`}
                            >
                              {service.auto_payment_enabled ? "Auto ON" : "Manual"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={service.is_active ? "default" : "secondary"}>
                            {service.is_active ? (
                              <span className="inline-flex items-center gap-1">
                                <Eye className="h-3 w-3" /> Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <EyeOff className="h-3 w-3" /> Hidden
                              </span>
                            )}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEdit(service)}
                          >
                            <Edit className="mr-1.5 h-3.5 w-3.5" />
                            Edit &amp; QR
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="courses" className="min-w-0">
          <StartupCatalogManager />
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl p-4 sm:max-w-2xl sm:p-6">
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMut.mutate(editing);
              }}
              className="space-y-4"
            >
              <DialogHeader className="pr-8 text-left">
                <DialogTitle className="flex min-w-0 items-start gap-2 text-left leading-snug">
                  <Layers className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span className="min-w-0 break-words">
                    {editing.id ? `Configure "${editing.title}"` : "Add Custom Service & Payment QR"}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-left">
                  Changes immediately apply on the Services page, Contact dropdown, and new enquiries in My Enquiries.
                </DialogDescription>
              </DialogHeader>

              <div className="grid min-w-0 gap-3.5 sm:grid-cols-2">
                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label htmlFor="svc-title">Service Name</Label>
                  <Input
                    id="svc-title"
                    required
                    value={editing.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      setEditing((prev) =>
                        prev
                          ? {
                              ...prev,
                              title,
                              slug: slugEdited ? prev.slug : slugifyTitle(title),
                            }
                          : prev,
                      );
                    }}
                    placeholder="e.g. Startup Bootcamp & Pitch Mentoring"
                    className="h-11 sm:h-9"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <Label htmlFor="svc-slug">URL Slug</Label>
                  <Input
                    id="svc-slug"
                    required
                    value={editing.slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setEditing((prev) =>
                        prev ? { ...prev, slug: slugifyTitle(e.target.value) } : prev,
                      );
                    }}
                    placeholder="startup-bootcamp"
                    className="h-11 font-mono text-base sm:h-9 md:text-xs"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <Label htmlFor="svc-order">Display Order</Label>
                  <Input
                    id="svc-order"
                    type="number"
                    min="0"
                    value={editing.sortOrder}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, sortOrder: e.target.value } : prev))
                    }
                    className="h-11 sm:h-9"
                  />
                </div>

                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label htmlFor="svc-summary">Summary Description</Label>
                  <Textarea
                    id="svc-summary"
                    rows={2}
                    value={editing.summary}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, summary: e.target.value } : prev))
                    }
                    placeholder="Concise explanation shown on Services page..."
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <Label htmlFor="svc-fee">Default Service Fee (INR)</Label>
                  <Input
                    id="svc-fee"
                    type="number"
                    min="0"
                    step="1"
                    value={editing.feeAmount}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, feeAmount: e.target.value } : prev))
                    }
                    placeholder="Leave blank or 0 for free/custom quote"
                    className="h-11 font-mono sm:h-9"
                  />
                </div>

                <div className="min-w-0 space-y-1">
                  <Label htmlFor="svc-upi">Service UPI ID (optional if uploading QR)</Label>
                  <Input
                    id="svc-upi"
                    value={editing.upiId}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, upiId: e.target.value } : prev))
                    }
                    placeholder="nexora@okicici"
                    className="h-11 font-mono sm:h-9"
                  />
                </div>

                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label htmlFor="svc-note">Payment Note Shown Under QR (optional)</Label>
                  <Input
                    id="svc-note"
                    value={editing.paymentNote}
                    onChange={(e) =>
                      setEditing((prev) =>
                        prev ? { ...prev, paymentNote: e.target.value } : prev,
                      )
                    }
                    placeholder="Registration & training kit fee"
                    className="h-11 sm:h-9"
                  />
                </div>

                <div className="min-w-0 sm:col-span-2">
                  <QrUploadField
                    idPrefix="svc-qr"
                    customQrUrl={editing.customQrUrl}
                    onCustomQrChange={(url) =>
                      setEditing((prev) => (prev ? { ...prev, customQrUrl: url } : prev))
                    }
                    upiId={editing.upiId}
                    amount={editing.feeAmount ? Number(editing.feeAmount) : null}
                    note={editing.paymentNote || editing.title}
                  />
                </div>

                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label htmlFor="svc-deliverables">Deliverables (one per line, optional)</Label>
                  <Textarea
                    id="svc-deliverables"
                    rows={3}
                    value={editing.deliverablesText}
                    onChange={(e) =>
                      setEditing((prev) =>
                        prev ? { ...prev, deliverablesText: e.target.value } : prev,
                      )
                    }
                    placeholder={"Architecture blueprint\n1-on-1 founder training"}
                  />
                </div>

                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label htmlFor="svc-tags">Tags (comma separated, optional)</Label>
                  <Input
                    id="svc-tags"
                    value={editing.tagsText}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, tagsText: e.target.value } : prev))
                    }
                    placeholder="Mentorship, Architecture, Deployment"
                    className="h-11 sm:h-9"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 sm:col-span-2">
                  <div className="min-w-0 flex-1">
                    <Label htmlFor="svc-auto-pay" className="text-sm font-medium">
                      Auto Payment (show QR right after enquiry)
                    </Label>
                    <p className="text-xs text-slate-500">
                      When enabled, clients selecting this service unlock the payment QR immediately after submitting (using service fee/QR or Global Default). For branch courses, toggle per-branch inside Courses &amp; Fees.
                    </p>
                  </div>
                  <Switch
                    id="svc-auto-pay"
                    checked={editing.autoPaymentEnabled}
                    onCheckedChange={(checked) =>
                      setEditing((prev) =>
                        prev ? { ...prev, autoPaymentEnabled: checked } : prev,
                      )
                    }
                    className="shrink-0"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5 sm:col-span-2">
                  <div className="min-w-0 flex-1">
                    <Label htmlFor="svc-active" className="text-sm font-medium">
                      Show on public website &amp; enquiry form
                    </Label>
                    <p className="text-xs text-slate-500">
                      Turn off to temporarily archive this service without deleting past enquiries.
                    </p>
                  </div>
                  <Switch
                    id="svc-active"
                    checked={editing.isActive}
                    onCheckedChange={(checked) =>
                      setEditing((prev) => (prev ? { ...prev, isActive: checked } : prev))
                    }
                    className="shrink-0"
                  />
                </div>
              </div>

              <DialogFooter className="flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                {editing.id ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] w-full text-red-600 hover:bg-red-50 hover:text-red-700 sm:min-h-0 sm:w-auto"
                    disabled={deleteMut.isPending}
                    onClick={() => deleteMut.mutate(editing.id!)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    Delete Service
                  </Button>
                ) : (
                  <span className="text-center text-xs text-slate-500 sm:text-left">
                    {editing.feeAmount && Number(editing.feeAmount) > 0
                      ? `Default fee: ${formatInr(Number(editing.feeAmount))}`
                      : "No fixed upfront fee"}
                  </span>
                )}
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditing(null)}
                    className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={saveMut.isPending}
                    className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
                  >
                    {saveMut.isPending ? "Saving..." : "Save Service & QR"}
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
