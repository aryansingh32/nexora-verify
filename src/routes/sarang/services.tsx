import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit,
  Eye,
  EyeOff,
  IndianRupee,
  Layers,
  Plus,
  QrCode,
  Trash2,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { formatInr } from "@/lib/enquiry-status";
import {
  deleteServiceItem,
  getAdminServicesCatalog,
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
          isActive: state.isActive,
          sortOrder: Number.parseInt(state.sortOrder, 10) || 10,
        },
      });
    },
    onSuccess: () => {
      toast.success("Service & payment QR saved");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
    },
    onError: (err: Error) => toast.error(err.message || "Could not save service"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteServiceItem({ data: { id } }),
    onSuccess: () => {
      toast.success("Service removed");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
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
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Services &amp; Payment QRs
          </h1>
          <p className="text-sm text-slate-600">
            Add custom services, set fees, and upload custom UPI QR images from gallery for each and every service.
          </p>
        </div>
        <Button onClick={openNew} className="min-h-[42px]">
          <Plus className="mr-1.5 h-4 w-4" />
          Add Custom Service
        </Button>
      </div>

      {data && !data.schemaReady && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Database migration required:</strong> Run{" "}
          <code className="font-mono">supabase/migrations/20261217235500_services_and_custom_qr.sql</code>{" "}
          in your Supabase SQL Editor to persist custom services and QR codes across the site.
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Service Name &amp; Summary</TableHead>
                <TableHead>Default Fee</TableHead>
                <TableHead>UPI / Custom QR</TableHead>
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
                            className="h-10 w-10 rounded border border-slate-200 bg-white object-contain p-0.5"
                          />
                        ) : service.upi_id ? (
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded border border-slate-200 bg-slate-50 text-primary">
                            <QrCode className="h-5 w-5" />
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                        <div className="text-xs">
                          {service.custom_qr_url && (
                            <span className="block font-medium text-emerald-700">
                              Custom QR attached
                            </span>
                          )}
                          {service.upi_id && (
                            <code className="font-mono text-[11px] text-slate-600">
                              {service.upi_id}
                            </code>
                          )}
                        </div>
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

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMut.mutate(editing);
              }}
              className="space-y-4"
            >
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-primary" />
                  {editing.id ? `Configure "${editing.title}"` : "Add Custom Service & Payment QR"}
                </DialogTitle>
                <DialogDescription>
                  Changes immediately apply on the Services page, Contact dropdown, and new enquiries in My Enquiries.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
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
                  />
                </div>

                <div className="space-y-1">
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
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="svc-order">Display Order</Label>
                  <Input
                    id="svc-order"
                    type="number"
                    min="0"
                    value={editing.sortOrder}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, sortOrder: e.target.value } : prev))
                    }
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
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

                <div className="space-y-1">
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
                    className="font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="svc-upi">Service UPI ID (optional if uploading QR)</Label>
                  <Input
                    id="svc-upi"
                    value={editing.upiId}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, upiId: e.target.value } : prev))
                    }
                    placeholder="nexora@okicici"
                    className="font-mono"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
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
                  />
                </div>

                <div className="sm:col-span-2">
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

                <div className="space-y-1 sm:col-span-2">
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

                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="svc-tags">Tags (comma separated, optional)</Label>
                  <Input
                    id="svc-tags"
                    value={editing.tagsText}
                    onChange={(e) =>
                      setEditing((prev) => (prev ? { ...prev, tagsText: e.target.value } : prev))
                    }
                    placeholder="Mentorship, Architecture, Deployment"
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 sm:col-span-2">
                  <div>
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
                  />
                </div>
              </div>

              <DialogFooter className="gap-2 border-t border-slate-200 pt-4 sm:justify-between">
                {editing.id ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    disabled={deleteMut.isPending}
                    onClick={() => deleteMut.mutate(editing.id!)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    Delete Service
                  </Button>
                ) : (
                  <span className="text-xs text-slate-500">
                    {editing.feeAmount && Number(editing.feeAmount) > 0
                      ? `Default fee: ${formatInr(Number(editing.feeAmount))}`
                      : "No fixed upfront fee"}
                  </span>
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saveMut.isPending}>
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
