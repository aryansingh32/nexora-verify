import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { Eye, Inbox, Mail, Search, Trash2 } from "lucide-react";
import { deleteEnquiry, getEnquiries } from "@/lib/admin.functions";
import { Pagination } from "@/components/admin/Pagination";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/sarang/enquiries")({
  component: EnquiriesPage,
});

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
}

function EnquiriesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<EnquiryRow | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const { data, isLoading } = useQuery({
    queryKey: ["enquiries", debouncedSearch, page],
    queryFn: () =>
      getEnquiries({
        data: { search: debouncedSearch, page, pageSize: 15 },
      }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteEnquiry({ data: { id } }),
    onSuccess: () => {
      toast.success("Enquiry removed");
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ["enquiries"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err: Error) => toast.error(err.message || "Could not delete enquiry"),
  });

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Enquiries
          </h1>
          <p className="text-slate-500 text-sm">
            Incoming contact and project support queries submitted from the website.
          </p>
        </div>
        {data && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700">
            <Inbox className="h-4 w-4 text-primary" />
            <span>{data.total} total</span>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/50">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search name, email, company, service, or message..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead>Received</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Service / Budget</TableHead>
                <TableHead>Message</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-56" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : !data || data.rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center text-slate-500">
                    No enquiries found yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer hover:bg-slate-50/80"
                    onClick={() => setSelected(row)}
                  >
                    <TableCell className="text-xs text-slate-600 whitespace-nowrap align-top">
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
                      <div className="text-xs text-slate-600 mt-0.5">{row.email}</div>
                      {row.phone && (
                        <div className="text-xs text-slate-500">{row.phone}</div>
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      {row.service ? (
                        <Badge variant="secondary" className="font-normal">
                          {row.service}
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">General</span>
                      )}
                      {row.budget && (
                        <div className="text-xs text-slate-500 mt-1">{row.budget}</div>
                      )}
                    </TableCell>
                    <TableCell className="max-w-sm align-top">
                      <p className="text-sm text-slate-700 line-clamp-2">{row.message}</p>
                    </TableCell>
                    <TableCell
                      className="text-right align-top whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelected(row)}
                        aria-label={`View enquiry from ${row.name}`}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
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

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>
                  Received {format(new Date(selected.created_at), "PPP 'at' p")}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div>
                    <span className="text-xs text-slate-500 block">Email</span>
                    <a
                      href={`mailto:${selected.email}`}
                      className="font-medium text-primary hover:underline break-all"
                    >
                      {selected.email}
                    </a>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Phone</span>
                    <span className="font-medium text-slate-900">
                      {selected.phone || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Company</span>
                    <span className="font-medium text-slate-900">
                      {selected.company || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Service / Budget</span>
                    <span className="font-medium text-slate-900">
                      {selected.service || "General"}
                      {selected.budget ? ` · ${selected.budget}` : ""}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-xs font-medium text-slate-500 block mb-1.5">
                    Message
                  </span>
                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {selected.message}
                  </div>
                </div>
              </div>

              <DialogFooter className="gap-2 sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  disabled={deleteMut.isPending}
                  onClick={() => deleteMut.mutate(selected.id)}
                >
                  <Trash2 className="h-4 w-4 mr-1.5" />
                  Delete
                </Button>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline">
                    <a
                      href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.service || "Your enquiry"} — Nexora Digital Solutions`)}`}
                    >
                      <Mail className="h-4 w-4 mr-1.5" />
                      Reply via Email
                    </a>
                  </Button>
                  <Button type="button" onClick={() => setSelected(null)}>
                    Close
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
