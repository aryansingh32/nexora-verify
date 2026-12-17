import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Clock, Mail, MapPin, Send, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { BUDGET_OPTIONS, COMPANY, SERVICE_NAMES } from "@/lib/company";
import { contactSchema, submitEnquiry } from "@/lib/contact.functions";

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>) => ({
    service: typeof search.service === "string" ? search.service : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Contact Nexora Digital Solutions Private Limited" },
      {
        name: "description",
        content:
          "Tell us about your project or startup support request. Nexora Digital Solutions responds within one business day — Noida, Uttar Pradesh, India.",
      },
      { property: "og:title", content: "Contact | Nexora Digital Solutions" },
      { property: "og:description", content: "Start a project or ask a question. We reply within one business day." },
    ],
  }),
  component: ContactPage,
});

const FIELDS = ["name", "company", "email", "phone", "service", "budget", "message"] as const;
type FieldErrors = Partial<Record<(typeof FIELDS)[number], string>>;

function ContactPage() {
  const { service: initialService } = Route.useSearch();
  const send = useServerFn(submitEnquiry);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  const matchedService = SERVICE_NAMES.find((s) => s === initialService) ?? "";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    const raw = Object.fromEntries(FIELDS.map((f) => [f, String(fd.get(f) ?? "")]));

    const parsed = contactSchema.safeParse(raw);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as (typeof FIELDS)[number];
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      toast.error("Please check the highlighted fields.");
      return;
    }

    setErrors({});
    setPending(true);
    try {
      await send({ data: parsed.data });
      setSent(true);
      form.reset();
      toast.success("Thank you — your enquiry has been sent.");
    } catch {
      toast.error(`Unable to send right now. Please email ${COMPANY.email} directly.`);
    } finally {
      setPending(false);
    }
  }

  return (
    <SiteLayout>
      <PageHero
        title="Tell us what you are building or resolving"
        lead="Share context on your software project, automation workflow, or startup mentoring needs. Every enquiry routes to our engineering team for a same-day or next-business-day response."
      />

      <section className="container-page grid gap-10 py-14 sm:py-16 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="surface-card p-6 sm:p-8 md:p-9">
          {sent ? (
            <div className="py-10 text-center" role="status">
              <CheckCircle2 className="mx-auto size-11 text-success" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-semibold text-foreground">Enquiry sent</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                Your enquiry has been recorded and forwarded to{" "}
                <span className="font-medium text-foreground">{COMPANY.email}</span>. We will reply
                within one business day.
              </p>
              <Button variant="outline" className="mt-6 h-10" onClick={() => setSent(false)}>
                Send another enquiry
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-5">
              <h2 className="text-lg font-semibold text-foreground">Project &amp; support enquiry</h2>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="name" label="Full name" error={errors.name}>
                  <Input
                    id="name"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={100}
                    placeholder="Priya Nair"
                    aria-invalid={Boolean(errors.name)}
                    className="h-10"
                  />
                </Field>
                <Field id="company" label="Company or venture" optional error={errors.company}>
                  <Input
                    id="company"
                    name="company"
                    autoComplete="organization"
                    maxLength={120}
                    placeholder="Acme Distribution"
                    aria-invalid={Boolean(errors.company)}
                    className="h-10"
                  />
                </Field>
                <Field id="email" label="Work email" error={errors.email}>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={255}
                    placeholder="priya@acme.com"
                    aria-invalid={Boolean(errors.email)}
                    className="h-10"
                  />
                </Field>
                <Field id="phone" label="Phone" optional error={errors.phone}>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={40}
                    placeholder="+91 98XXX XXXXX"
                    aria-invalid={Boolean(errors.phone)}
                    className="h-10"
                  />
                </Field>
                <Field id="service" label="Service or support area" optional error={errors.service}>
                  <select
                    id="service"
                    name="service"
                    className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    defaultValue={matchedService}
                  >
                    <option value="">Select an area</option>
                    {SERVICE_NAMES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="budget" label="Indicative budget" optional error={errors.budget}>
                  <select
                    id="budget"
                    name="budget"
                    className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    defaultValue=""
                  >
                    <option value="">Select a range</option>
                    {BUDGET_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field id="message" label="How can we help?" error={errors.message}>
                <Textarea
                  id="message"
                  name="message"
                  required
                  rows={5}
                  maxLength={2000}
                  placeholder="Describe the software system, workflow automation, or startup mentoring goals you would like to discuss."
                  aria-invalid={Boolean(errors.message)}
                />
              </Field>

              <Button type="submit" size="lg" className="h-11 w-full sm:w-auto" disabled={pending}>
                {pending ? (
                  "Sending enquiry…"
                ) : (
                  <>
                    Send enquiry <Send className="size-4" aria-hidden="true" />
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground">
                Enquiries are sent directly to{" "}
                <span className="font-medium text-foreground">{COMPANY.email}</span> and used only
                to respond to your request.
              </p>
            </form>
          )}
        </div>

        <aside className="space-y-5">
          <div className="surface-card p-6 sm:p-7">
            <h2 className="text-base font-semibold text-foreground">Direct contact</h2>
            <ul className="mt-4 space-y-3.5 text-sm text-muted-foreground">
              <li>
                <a
                  href={`mailto:${COMPANY.email}`}
                  className="inline-flex items-start gap-2.5 font-medium text-foreground transition-colors hover:text-primary"
                >
                  <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="break-all">{COMPANY.email}</span>
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{COMPANY.address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{COMPANY.hours}</span>
              </li>
            </ul>
          </div>

          <div className="surface-card p-6 sm:p-7">
            <h2 className="text-base font-semibold text-foreground">What happens next</h2>
            <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">01</span>
                <span>We review your enquiry and technical fit.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">02</span>
                <span>A focused 30-minute discovery call at your convenience.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">03</span>
                <span>A clear written outline of scope, sequence, and indicative cost.</span>
              </li>
            </ol>
          </div>
        </aside>
      </section>
    </SiteLayout>
  );
}

function Field({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean | undefined;
  error?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {optional && <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
