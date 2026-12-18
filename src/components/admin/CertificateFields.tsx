import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CertificateInput } from "@/lib/admin.schemas";

const CERTIFICATE_TYPES = [
  "Completion",
  "Achievement",
  "Professional",
  "Participation",
  "Excellence",
];

export type CertificateFieldsValue = Omit<CertificateInput, "id" | "holderId" | "status">;

export function CertificateFields<T extends CertificateFieldsValue>({
  value,
  onChange,
  allowCustomType = false,
}: {
  value: T;
  onChange: (value: T) => void;
  allowCustomType?: boolean;
}) {
  const id = useId();

  function field(key: keyof CertificateFieldsValue) {
    return {
      id: `${id}-${key}`,
      value: value[key] ?? "",
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        onChange({ ...value, [key]: event.target.value }),
    };
  }

  return (
    <div className="grid min-w-0 gap-x-4 gap-y-4 sm:grid-cols-2">
      <div className="min-w-0 space-y-2 sm:col-span-2">
        <Label htmlFor={field("title").id}>Certificate title *</Label>
        <Input {...field("title")} minLength={3} maxLength={160} required className="h-11 sm:h-9" />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={field("certType").id}>Certificate type *</Label>
        {allowCustomType ? (
          <>
            <Input
              {...field("certType")}
              list={`${id}-types`}
              minLength={2}
              maxLength={60}
              required
              className="h-11 sm:h-9"
            />
            <datalist id={`${id}-types`}>
              {[...CERTIFICATE_TYPES, "Training", "Internship"].map((type) => (
                <option key={type} value={type} />
              ))}
            </datalist>
          </>
        ) : (
          <Select
            value={value.certType}
            onValueChange={(certType) => onChange({ ...value, certType })}
          >
            <SelectTrigger id={field("certType").id} className="h-11 sm:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CERTIFICATE_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={field("program").id}>Program or course (optional)</Label>
        <Input {...field("program")} maxLength={160} className="h-11 sm:h-9" />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={field("internshipPeriod").id}>
          Training or internship duration (optional)
        </Label>
        <Input
          {...field("internshipPeriod")}
          placeholder="e.g. Jan–Mar 2026 or 12 weeks"
          maxLength={160}
          className="h-11 sm:h-9"
        />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={field("organization").id}>Issuing organization (optional)</Label>
        <Input {...field("organization")} maxLength={160} className="h-11 sm:h-9" />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={field("issuedAt").id}>Issue date *</Label>
        <Input
          {...field("issuedAt")}
          type="date"
          max={value.expiresAt || undefined}
          required
          className="h-11 min-w-0 sm:h-9"
        />
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={field("expiresAt").id}>Expiry date (optional)</Label>
        <Input
          {...field("expiresAt")}
          type="date"
          min={value.issuedAt || undefined}
          className="h-11 min-w-0 sm:h-9"
        />
      </div>
      <div className="min-w-0 space-y-2 sm:col-span-2">
        <Label htmlFor={field("description").id}>Certificate description (optional)</Label>
        <Textarea {...field("description")} maxLength={1200} rows={3} />
      </div>
    </div>
  );
}
