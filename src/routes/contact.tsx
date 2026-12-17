import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock, Copy, ExternalLink, Mail, MapPin, Send, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { BUDGET_OPTIONS, COMPANY, SERVICE_NAMES } from "@/lib/company";
import { contactSchema, submitEnquiry, type ContactInput } from "@/lib/contact.functions";
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  formatEnquiryBody,
  formatEnquirySubject,
} from "@/lib/mailto";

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

interface SubmittedState {
  data: ContactInput;
  autoEmailSent: boolean;
  dbSaved: boolean;
  mailtoUrl: string;
  gmailUrl: string;
}

async function tryClientFormSubmit(data: ContactInput): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(COMPANY.email)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        company: data.company || "-",
        phone: data.phone || "-",
        service: data.service || "-",
        budget: data.budget || "-",
        message: data.message,
        _subject: formatEnquirySubject(data),
        _replyto: data.email,
        _template: "table",
        _captcha: "false",
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const json = (await res.json().catch(() => ({}))) as { success?: boolean | string };
    return json.success === true || json.success === "true";
  } catch {
    return false;
  }
}

function triggerMailtoClient(mailtoUrl: string) {
  const link = document.createElement("a");
  link.href = mailtoUrl;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function ContactPage() {
  const { service: initialService } = Route.useSearch();
  const send = useServerFn(submitEnquiry);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedState | null>(null);
  const [copied, setCopied] = useState(false);

  const matchedService = SERVICE_NAMES.find((s) => s === initialService) ?? "";
  const [selectedService, setSelectedService] = useState(matchedService);

  useEffect(() => {
    if (matchedService) {
      setSelectedService(matchedService);
    }
  }, [matchedService]);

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

    let dbSaved = false;
    let autoEmailSent = false;

    try {
      const res = await send({ data: parsed.data });
      dbSaved = Boolean(res?.dbSaved);
      autoEmailSent = Boolean(res?.autoEmailSent);
    } catch (err) {
      console.warn("[contact] Server enquiry dispatch failed, falling back:", err);
    }

    // First check auto way: if server had no configured mail provider, check FormSubmit AJAX relay
    if (!autoEmailSent) {
      autoEmailSent = await tryClientFormSubmit(parsed.data);
    }

    const mailtoUrl = buildMailtoUrl(parsed.data, COMPANY.email);
    const gmailUrl = buildGmailComposeUrl(parsed.data, COMPANY.email);

    if (!autoEmailSent) {
      // Open user's mail client pre-filled with all enquiry details so they can click Send immediately
      triggerMailtoClient(mailtoUrl);
      toast.info(`Mail draft opened for ${COMPANY.email} — click Send in your email app to finish.`);
    } else {
      toast.success(`Thank you — your enquiry has been sent to ${COMPANY.email}.`);
    }

    setSubmitted({
      data: parsed.data,
      autoEmailSent,
      dbSaved,
      mailtoUrl,
      gmailUrl,
    });
    form.reset();
    setSelectedService("");
    setPending(false);
  }

  async function copyEnquiryDetails() {
    if (!submitted) return;
    const text = `To: ${COMPANY.email}\nSubject: ${formatEnquirySubject(submitted.data)}\n\n${formatEnquiryBody(submitted.data)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Enquiry details copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please select and copy from your email draft.");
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
          {submitted ? (
            <div className="py-6 text-center sm:py-8" role="status">
              <CheckCircle2 className="mx-auto size-11 text-success" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-semibold text-foreground">
                {submitted.autoEmailSent
                  ? "Enquiry sent"
                  : "Enquiry ready — send via your email app"}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                {submitted.autoEmailSent ? (
                  <>
                    Your enquiry has been dispatched to{" "}
                    <span className="font-medium text-foreground">{COMPANY.email}</span>. We will
                    reply within one business day.
                  </>
                ) : (
                  <>
                    We{submitted.dbSaved ? " saved your enquiry and" : ""} opened a pre-filled
                    email draft addressed to{" "}
                    <span className="font-medium text-foreground">{COMPANY.email}</span>. Click
                    Send in your mail client, or use one of the quick options below:
                  </>
                )}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button asChild className="h-10">
                  <a href={submitted.mailtoUrl}>
                    <Mail className="size-4" aria-hidden="true" />
                    Open Mail App
                  </a>
                </Button>
                <Button asChild variant="outline" className="h-10">
                  <a href={submitted.gmailUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" aria-hidden="true" />
                    Send via Gmail Web
                  </a>
                </Button>
                <Button type="button" variant="outline" className="h-10" onClick={copyEnquiryDetails}>
                  {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  {copied ? "Copied" : "Copy Details"}
                </Button>
              </div>

              <div className="mt-6 border-t border-border pt-5">
                <Button variant="ghost" size="sm" onClick={() => setSubmitted(null)}>
                  Send another enquiry
                </Button>
              </div>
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
                    value={selectedService}
                    onChange={(e) => setSelectedService(e.target.value)}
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
                Enquiries route automatically to{" "}
                <span className="font-medium text-foreground">{COMPANY.email}</span>, or open a
                pre-filled email draft in your mail app if manual confirmation is needed.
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
                  href={`mailto:${COMPANY.email}?subject=${encodeURIComponent("Project Enquiry — Nexora Digital Solutions")}`}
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
