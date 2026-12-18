import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown } from "lucide-react";
import { getHolders } from "@/lib/admin.functions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type CertificateHolderOption = { id: string; name: string; email: string };

export function CertificateHolderSelect({
  value,
  onChange,
  enquiryHolder,
}: {
  value: CertificateHolderOption | null;
  onChange: (value: CertificateHolderOption | null) => void;
  enquiryHolder?: Omit<CertificateHolderOption, "id">;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const query = useQuery({
    queryKey: ["holders-search", search],
    enabled: open,
    queryFn: () => getHolders({ data: { search, status: "active", page: 1, pageSize: 20 } }),
  });

  function select(holder: CertificateHolderOption | null) {
    onChange(holder);
    setOpen(false);
    setSearch("");
  }

  return (
    <div className="flex min-w-0 flex-col space-y-2">
      <Label htmlFor={id}>Holder *</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="min-h-[44px] w-full min-w-0 justify-between font-normal sm:min-h-9"
          >
            <span className="truncate text-left">
              {value?.name ?? enquiryHolder?.name ?? "Search for a holder"}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0"
        >
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search active holders…"
              value={search}
              onValueChange={setSearch}
            />
            <CommandList>
              {enquiryHolder && (
                <CommandGroup heading="This enquiry">
                  <CommandItem
                    value="enquiry-holder"
                    onSelect={() => select(null)}
                    className="min-h-[44px] sm:min-h-0"
                  >
                    <Check
                      className={cn("mr-2 h-4 w-4 shrink-0", value ? "opacity-0" : "opacity-100")}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{enquiryHolder.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {enquiryHolder.email}
                      </div>
                    </div>
                  </CommandItem>
                </CommandGroup>
              )}
              {query.isLoading || query.isError || !query.data?.rows.length ? (
                <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
                  {query.isLoading
                    ? "Searching…"
                    : query.isError
                      ? "Could not load holders."
                      : "No matching holders."}
                </p>
              ) : (
                <CommandGroup heading={enquiryHolder ? "Active holders" : undefined}>
                  {query.data.rows.map((holder) => (
                    <CommandItem
                      key={holder.id}
                      value={holder.id}
                      onSelect={() => select(holder)}
                      className="min-h-[44px] sm:min-h-0"
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4 shrink-0",
                          value?.id === holder.id ? "opacity-100" : "opacity-0",
                        )}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{holder.name}</div>
                        <div className="truncate text-xs text-muted-foreground">{holder.email}</div>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
