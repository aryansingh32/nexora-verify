import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getHolders, upsertCertificate } from "@/lib/admin.functions";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronLeft, Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { CertificateInput } from "@/lib/admin.schemas";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";

export const Route = createFileRoute("/sarang/certificates/new")({
  component: NewCertificatePage,
});

function NewCertificatePage() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const [formData, setFormData] = useState<Omit<CertificateInput, "id">>({
    holderId: "",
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

  const { data: holdersData, isLoading: isLoadingHolders } = useQuery({
    queryKey: ["holders-search", search],
    queryFn: () =>
      getHolders({
        data: { search, status: "active", page: 1, pageSize: 20 },
      }),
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
    if (!formData.holderId) {
      toast.error("Please select a holder");
      return;
    }
    upsertMut.mutate(formData);
  };

  const selectedHolder = holdersData?.rows.find(
    (h) => h.id === formData.holderId
  );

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
            <div className="space-y-2 flex flex-col min-w-0">
              <Label htmlFor="holder-combobox">Holder *</Label>
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="holder-combobox"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className="w-full min-w-0 min-h-[44px] sm:min-h-9 justify-between font-normal"
                  >
                    <span className="truncate text-left">
                      {selectedHolder ? selectedHolder.name : "Search and select a holder..."}
                    </span>
                    <ChevronsUpDown
                      className="ml-2 h-4 w-4 shrink-0 opacity-50"
                      aria-hidden="true"
                    />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0"
                >
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Search users..."
                      value={search}
                      onValueChange={setSearch}
                    />
                    <CommandList>
                      <CommandEmpty>
                        {isLoadingHolders ? "Searching..." : "No holder found."}
                      </CommandEmpty>
                      <CommandGroup>
                        {holdersData?.rows.map((holder) => (
                          <CommandItem
                            key={holder.id}
                            value={holder.id}
                            className="min-h-[44px] sm:min-h-0"
                            onSelect={(currentValue) => {
                              setFormData({
                                ...formData,
                                holderId: currentValue,
                              });
                              setOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4 shrink-0",
                                formData.holderId === holder.id ? "opacity-100" : "opacity-0",
                              )}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-medium">{holder.name}</div>
                              <div className="truncate text-xs text-slate-500">{holder.email}</div>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2 min-w-0">
                <Label htmlFor="title">Certificate Title *</Label>
                <Input
                  id="title"
                  placeholder="e.g. Full Stack Web Development"
                  className="h-11 sm:h-9"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2 min-w-0">
                <Label htmlFor="type">Certificate Type *</Label>
                <Select
                  value={formData.certType}
                  onValueChange={(v) =>
                    setFormData({ ...formData, certType: v })
                  }
                >
                  <SelectTrigger id="type" className="h-11 sm:h-9 text-base sm:text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Completion">Completion</SelectItem>
                    <SelectItem value="Achievement">Achievement</SelectItem>
                    <SelectItem value="Professional">Professional</SelectItem>
                    <SelectItem value="Participation">Participation</SelectItem>
                    <SelectItem value="Excellence">Excellence</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2 min-w-0">
                <Label htmlFor="program">Program / Course (Optional)</Label>
                <Input
                  id="program"
                  className="h-11 sm:h-9"
                  value={formData.program}
                  onChange={(e) =>
                    setFormData({ ...formData, program: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2 min-w-0">
                <Label htmlFor="internshipPeriod">Internship Period (Optional)</Label>
                <Input
                  id="internshipPeriod"
                  placeholder="e.g. Jan 2026 - Mar 2026"
                  className="h-11 sm:h-9"
                  value={formData.internshipPeriod}
                  onChange={(e) =>
                    setFormData({ ...formData, internshipPeriod: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-2 min-w-0">
              <Label htmlFor="desc">Description (Optional)</Label>
              <Textarea
                id="desc"
                className="min-h-24"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              />
            </div>

            <div className="space-y-2 min-w-0">
              <Label htmlFor="org">Issuing Organization (Optional)</Label>
              <Input
                id="org"
                placeholder="e.g. Nexora Digital Solutions"
                className="h-11 sm:h-9"
                value={formData.organization}
                onChange={(e) =>
                  setFormData({ ...formData, organization: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2 min-w-0">
                <Label htmlFor="issued">Issue Date *</Label>
                <Input
                  id="issued"
                  type="date"
                  className="w-full min-w-0 h-11 sm:h-9"
                  value={formData.issuedAt}
                  onChange={(e) =>
                    setFormData({ ...formData, issuedAt: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2 min-w-0">
                <Label htmlFor="expires">Expiry Date (Optional)</Label>
                <Input
                  id="expires"
                  type="date"
                  className="w-full min-w-0 h-11 sm:h-9"
                  value={formData.expiresAt}
                  onChange={(e) =>
                    setFormData({ ...formData, expiresAt: e.target.value })
                  }
                />
              </div>
            </div>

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
