import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getHolder } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChevronLeft, Building2, Phone, Mail, Calendar, Eye } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";

export const Route = createFileRoute("/sarang/users/$id")({
  component: UserDetailPage,
});

function UserDetailPage() {
  const { id } = Route.useParams();

  const { data, isLoading } = useQuery({
    queryKey: ["holder", id],
    queryFn: () => getHolder({ data: { id } }),
  });

  if (isLoading) {
    return (
      <div className="min-w-0 w-full p-4 sm:p-6 space-y-4 sm:space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!data?.holder) {
    return (
      <div className="min-w-0 w-full p-4 sm:p-6 max-w-5xl mx-auto text-center">
        <h2 className="text-xl font-semibold mb-4">User not found</h2>
        <Button asChild className="w-full sm:w-auto h-11 sm:h-9">
          <Link to="/sarang/users">Back to Users</Link>
        </Button>
      </div>
    );
  }

  const { holder, certificates } = data;
  const initials = holder.name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  const getCertBadgeClass = (certStatus: string) =>
    certStatus === "valid"
      ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-transparent"
      : "bg-red-100 text-red-700 hover:bg-red-100 border-transparent";

  return (
    <div className="min-w-0 w-full p-4 sm:p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="-ml-3 mb-2 text-slate-500 h-11 sm:h-8"
        >
          <Link to="/sarang/users">
            <ChevronLeft className="h-4 w-4 mr-1" aria-hidden="true" />
            Back to Users
          </Link>
        </Button>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            User Details
          </h1>
        </div>
      </div>

      <Card className="min-w-0 overflow-hidden">
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col md:flex-row gap-4 sm:gap-6 items-start">
            <Avatar className="h-16 w-16 sm:h-24 sm:w-24 border-2 border-slate-100 shadow-sm shrink-0">
              <AvatarFallback className="text-xl sm:text-2xl bg-primary/5 text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 w-full space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 break-words">
                    {holder.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <Badge variant="outline" className="text-slate-600 bg-slate-50">
                      {holder.holder_type}
                    </Badge>
                    <Badge
                      className={
                        holder.status === "active"
                          ? "bg-green-100 text-green-700 hover:bg-green-100 border-transparent shadow-none"
                          : "bg-slate-100 text-slate-600 border-transparent shadow-none"
                      }
                    >
                      {holder.status}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 text-sm pt-4 border-t border-slate-100">
                <div className="flex items-center text-slate-600 gap-2 min-w-0">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="break-all">{holder.email}</span>
                </div>
                <div className="flex items-center text-slate-600 gap-2 min-w-0">
                  <Phone className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="break-words">{holder.phone || "—"}</span>
                </div>
                <div className="flex items-center text-slate-600 gap-2 min-w-0">
                  <Building2 className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="break-words">{holder.organization || "—"}</span>
                </div>
                <div className="flex items-center text-slate-600 gap-2 min-w-0">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>Joined {format(new Date(holder.created_at), "MMM d, yyyy")}</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4 min-w-0">
        <h3 className="text-lg font-semibold text-slate-900">
          Certificates ({certificates.length})
        </h3>
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden min-w-0">
          {/* Mobile card list */}
          <div className="md:hidden divide-y divide-slate-200">
            {certificates.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No certificates found for this user.
              </div>
            ) : (
              certificates.map((cert) => (
                <div key={cert.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs text-slate-500 break-all">
                        {cert.certificate_number}
                      </p>
                      <h4 className="font-semibold text-slate-900 break-words mt-0.5">
                        {cert.title}
                      </h4>
                    </div>
                    <Badge
                      variant="secondary"
                      className={`shrink-0 ${getCertBadgeClass(cert.status)}`}
                    >
                      {cert.status}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      <span className="text-slate-400">Type:</span>{" "}
                      {cert.cert_type}
                    </span>
                    <span className="whitespace-nowrap">
                      <span className="text-slate-400">Issued:</span>{" "}
                      {format(new Date(cert.issued_at), "MMM d, yyyy")}
                    </span>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="w-full h-11 justify-center"
                  >
                    <Link to="/sarang/certificates/$id" params={{ id: cert.id }}>
                      <Eye className="h-4 w-4 mr-2" aria-hidden="true" />
                      View Certificate
                    </Link>
                  </Button>
                </div>
              ))
            )}
          </div>

          {/* Desktop table */}
          <div
            className="hidden md:block overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="User certificates table"
          >
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead>Certificate #</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {certificates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                      No certificates found for this user.
                    </TableCell>
                  </TableRow>
                ) : (
                  certificates.map((cert) => (
                    <TableRow key={cert.id}>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {cert.certificate_number}
                      </TableCell>
                      <TableCell className="font-medium text-slate-900">
                        {cert.title}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {cert.cert_type}
                      </TableCell>
                      <TableCell className="text-slate-600 whitespace-nowrap">
                        {format(new Date(cert.issued_at), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={getCertBadgeClass(cert.status)}
                        >
                          {cert.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" asChild>
                          <Link to="/sarang/certificates/$id" params={{ id: cert.id }}>
                            <Eye className="h-4 w-4 mr-2" aria-hidden="true" />
                            View
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
