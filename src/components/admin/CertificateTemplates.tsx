import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  applyCertificateTemplate,
  captureCertificateTemplate,
  certificateTemplateInputSchema,
  type CertificateFieldsValue,
  type CertificateTemplate,
  type CertificateTemplateInput,
} from "@/lib/certificate-template";
import {
  getCertificateTemplates,
  saveCertificateTemplate,
} from "@/lib/certificate-template.functions";

const queryKey = ["certificate-templates"] as const;

export function CertificateTemplates<T extends CertificateFieldsValue>({
  value,
  onChange,
}: {
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  const queryClient = useQueryClient();
  const [showSave, setShowSave] = useState(false);
  const [name, setName] = useState("");
  const [reuseDates, setReuseDates] = useState(false);
  const [formError, setFormError] = useState("");
  const templates = useQuery({
    queryKey,
    queryFn: () => getCertificateTemplates(),
    retry: false,
  });

  const save = useMutation({
    mutationFn: (data: CertificateTemplateInput) => saveCertificateTemplate({ data }),
    onSuccess: (saved) => {
      queryClient.setQueryData<CertificateTemplate[]>(queryKey, (current = []) =>
        [...current.filter((item) => item.id !== saved.id), saved].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      void queryClient.invalidateQueries({ queryKey });
      setName("");
      setReuseDates(false);
      setShowSave(false);
      toast.success(`Saved “${saved.name}”`);
    },
    onError: (error) => setFormError(error.message),
  });

  function saveCurrentFields() {
    if (save.isPending) return;
    const result = certificateTemplateInputSchema.safeParse(
      captureCertificateTemplate(name, value, reuseDates),
    );
    if (!result.success) {
      setFormError(result.error.issues[0]?.message ?? "Check the template fields and try again.");
      return;
    }
    setFormError("");
    save.mutate(result.data);
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-3 border-b border-border pb-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id={`${id}-heading`} className="flex items-center gap-2 text-sm font-semibold">
          <Bookmark className="size-4 text-primary" aria-hidden="true" />
          Certificate templates
        </h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={showSave}
          aria-controls={`${id}-save`}
          disabled={save.isPending}
          onClick={() => {
            setShowSave(!showSave);
            setFormError("");
          }}
          className="min-h-11 sm:min-h-9"
        >
          <Plus className="size-4" aria-hidden="true" />
          Save current details
        </Button>
      </div>

      {templates.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading templates…
        </p>
      ) : templates.isError ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-sm text-muted-foreground">
            Could not load templates.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void templates.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : templates.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Fill in the certificate details, then save them to reuse.
        </p>
      ) : (
        <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-md border border-border">
          {templates.data.map((template) => (
            <li key={template.id}>
              <button
                type="button"
                aria-label={`Apply template ${template.name}`}
                onClick={() => {
                  onChange(applyCertificateTemplate(value, template));
                  toast.success(`Applied “${template.name}”`);
                }}
                className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 break-words font-medium">{template.name}</span>
                <span className="shrink-0 text-xs font-medium text-primary">Apply</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div id={`${id}-save`} hidden={!showSave} className="space-y-3">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-name`}>Template name</Label>
          <Input
            id={`${id}-name`}
            className="min-h-11 sm:min-h-9"
            value={name}
            placeholder="e.g. Internship completion"
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
              setFormError("");
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              saveCurrentFields();
            }}
            disabled={save.isPending}
          />
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={reuseDates}
            onChange={(event) => setReuseDates(event.target.checked)}
            disabled={save.isPending}
            className="size-4 shrink-0 accent-primary"
          />
          Reuse the issue and expiry dates
        </label>
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        <Button
          type="button"
          onClick={saveCurrentFields}
          disabled={save.isPending}
          className="min-h-11 sm:min-h-9"
        >
          {save.isPending ? "Saving template…" : "Save template"}
        </Button>
      </div>
    </section>
  );
}
