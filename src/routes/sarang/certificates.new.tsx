import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { upsertCertificate } from "@/lib/admin.functions";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CertificateFields } from "@/components/admin/CertificateFields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronLeft } from "lucide-react";
import type { CertificateInput } from "@/lib/admin.schemas";
import {
  CertificateHolderSelect,
  type CertificateHolderOption,
} from "@/components/admin/CertificateHolderSelect";
import { format } from "date-fns";

export const Route = createFileRoute("/sarang/certificates/new")({
  component: NewCertificatePage,
});

function NewCertificatePage() {
  const navigate = useNavigate();
  const [holder, setHolder] = useState<CertificateHolderOption | null>(null);

  const [formData, setFormData] = useState<Omit<CertificateInput, "id" | "holderId">>({
    title: "",
    certType: "Completion",
    program: "",
    internshipPeriod: "",
    description: "",
    organization: "",
    issuedAt: format(new Date(), "yyyy-MM-dd"),
    expiresAt: "",
    status: "valid",
  });

  const upsertMut = useMutation({
    mutationFn: (vars: CertificateInput) => upsertCertificate({ data: vars }),
    onSuccess: (data) => {
      toast.success("Certificate created successfully");
      navigate({ to: `/sarang/certificates/${data.id}` });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holder) {
      toast.error("Please select a holder");
      return;
    }
    upsertMut.mutate({ ...formData, holderId: holder.id });
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-3xl mx-auto w-full min-w-0">
      <div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="-ml-2 sm:-ml-3 mb-2 min-h-[44px] sm:min-h-0 text-slate-500"
        >
          <Link to="/sarang/certificates">
            <ChevronLeft className="h-4 w-4 mr-1" aria-hidden="true" />
            Back to Certificates
          </Link>
        </Button>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Issue New Certificate
        </h1>
      </div>

      <Card className="min-w-0">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Certificate Details</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
            <CertificateHolderSelect value={holder} onChange={setHolder} />

            <CertificateFields value={formData} onChange={setFormData} />

            <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                asChild
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0"
              >
                <Link to="/sarang/certificates">Cancel</Link>
              </Button>
              <Button
                type="submit"
                disabled={upsertMut.isPending}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0"
              >
                {upsertMut.isPending ? "Issuing..." : "Issue Certificate"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
