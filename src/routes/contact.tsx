import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Lock,
  LogIn,
  Mail,
  MapPin,
  QrCode,
  Send,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { useAuthSession } from "@/hooks/useAuthSession";
import { authenticateOrProvisionClient } from "@/lib/client-auth";
import { BUDGET_OPTIONS, COMPANY } from "@/lib/company";
import { contactSchema, submitEnquiry, type ContactInput } from "@/lib/contact.functions";
import { getSuggestedEmailCorrection } from "@/lib/email-validation";
import { formatInr } from "@/lib/enquiry-status";
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  formatEnquiryBody,
  formatEnquirySubject,
} from "@/lib/mailto";
import {
  FALLBACK_CATALOG_SERVICES,
  getPublicServicesCatalog,
} from "@/lib/services.functions";

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): { service?: string } =>
    typeof search["service"] === "string" && search["service"].length > 0
      ? { service: search["service"] }
      : {},
  head: () => ({
    meta: [
      { title: "Contact Nexora Digital Solutions Private Limited" },
      {
        name: "description",
        content:
          "Tell us about your project or startup support request. Nexora Digital Solutions responds within one business day — Noida, Uttar Pradesh, India.",
      },
      { property: "og:title", content: "Contact | Nexora Digital Solutions" },
      {
        property: "og:description",
        content: "Start a project or ask a question. We reply within one business day.",
      },
    ],
  }),
  component: ContactPage,
});

const FIELDS = ["name", "company", "email", "phone", "service", "budget", "message"] as const;
type FieldErrors = Partial<Record<(typeof FIELDS)[number] | "password", string>>;

interface FallbackSubmittedState {
  data: ContactInput;
  autoEmailSent: boolean;
  mailtoUrl: string;
  gmailUrl: string;
}

function ContactPage() {
  const { service: initialService } = Route.useSearch();
  const navigate = useNavigate();
  const send = useServerFn(submitEnquiry);
  const { user, session, loading: authLoading } = useAuthSession();

  const { data: catalogData } = useQuery({
    queryKey: ["public-services-catalog"],
    queryFn: () => getPublicServicesCatalog(),
    staleTime: 60_000,
  });

  const servicesCatalog = catalogData?.services ?? FALLBACK_CATALOG_SERVICES;

  const [errors, setErrors] = useState<FieldErrors>({});
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [fallbackSubmitted, setFallbackSubmitted] = useState<FallbackSubmittedState | null>(null);
  const [copied, setCopied] = useState(false);

  const matchedService =
    servicesCatalog.find((s) => s.title === initialService)?.title ?? initialService ?? "";
  const [selectedService, setSelectedService] = useState(matchedService);
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (matchedService) {
      setSelectedService(matchedService);
    }
  }, [matchedService]);

  useEffect(() => {
    if (user?.email && !emailInput) {
      setEmailInput(user.email);
    }
    const metaName =
      typeof user?.user_metadata?.["full_name"] === "string"
        ? user.user_metadata["full_name"]
        : "";
    if (metaName && !nameInput) {
      setNameInput(metaName);
    }
  }, [emailInput, nameInput, user]);

  const activeServiceObj = useMemo(
    () => servicesCatalog.find((s) => s.title === selectedService),
    [selectedService, servicesCatalog],
  );

  const emailSuggestion = emailInput ? getSuggestedEmailCorrection(emailInput) : null;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBannerError(null);
    const form = event.currentTarget;
    const fd = new FormData(form);
    const raw = Object.fromEntries(FIELDS.map((f) => [f, String(fd.get(f) ?? "")]));

    const parsed = contactSchema.safeParse(raw);
    const nextErrors: FieldErrors = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as (typeof FIELDS)[number];
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
    }

    if (!user && passwordInput.length < 6) {
      nextErrors.password = "Enter a password (at least 6 characters) for your client account.";
    }

    if (Object.keys(nextErrors).length > 0 || !parsed.success) {
      setErrors(nextErrors);
      toast.error("Please check the highlighted fields.");
      return;
    }

    setErrors({});
    setPending(true);

    try {
      let accessToken = session?.access_token;

      if (!user) {
        const authResult = await authenticateOrProvisionClient({
          email: parsed.data.email,
          password: passwordInput,
          fullName: parsed.data.name,
        });

        if (!authResult.ok) {
          if (authResult.existingAccount) {
            setAuthBannerError(
              authResult.error ||
                "An account already exists with this email. Enter your existing password or click Sign In.",
            );
            toast.error("Existing account found — enter its password or sign in.");
            setPending(false);
            return;
          }
          if (!authResult.confirmationRequired) {
            setAuthBannerError(authResult.error || "Could not create client account.");
            toast.error(authResult.error || "Could not create client account.");
            setPending(false);
            return;
          }
        } else {
          accessToken = authResult.accessToken;
        }
      }

      const res = await send({
        data: {
          ...parsed.data,
          ...(accessToken ? { accessToken } : {}),
        },
      });

      if (!accessToken) {
        const mailtoUrl = buildMailtoUrl(parsed.data, COMPANY.email);
        const gmailUrl = buildGmailComposeUrl(parsed.data, COMPANY.email);
        setFallbackSubmitted({
          data: parsed.data,
          autoEmailSent: Boolean(res?.autoEmailSent),
          mailtoUrl,
          gmailUrl,
        });
        toast.success("Enquiry saved! Sign in anytime to manage it.");
        return;
      }

      toast.success(
        user
          ? "Enquiry saved — opening My Enquiries."
          : "Account ready & enquiry saved — opening My Enquiries.",
      );
      navigate({
        to: "/my-enquiries",
        search: res?.enquiryId ? { id: res.enquiryId } : {},
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not submit right now. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function copyEnquiryDetails() {
    if (!fallbackSubmitted) return;
    const text = `To: ${COMPANY.email}\nSubject: ${formatEnquirySubject(fallbackSubmitted.data)}\n\n${formatEnquiryBody(fallbackSubmitted.data)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Enquiry details copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically.");
    }
  }

  return (
    <SiteLayout>
      <PageHero
        title="Tell us what you are building or resolving"
        lead="Share context on your software project, automation workflow, or startup mentoring needs. Submit once to track status, pay fees via QR if applicable, message advisors, and receive certificates in My Enquiries."
      />

      <section className="container-page grid gap-10 py-14 sm:py-16 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="surface-card p-6 sm:p-8 md:p-9">
          {fallbackSubmitted ? (
            <div className="py-6 text-center sm:py-8" role="status">
              <CheckCircle2 className="mx-auto size-11 text-success" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-semibold text-foreground">Enquiry received</h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Your enquiry has been saved for our team
                {fallbackSubmitted.autoEmailSent ? ` and emailed to ${COMPANY.email}` : ""}. Sign in with your email and password to open My Enquiries.
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg" className="min-h-[44px] rounded-full px-6">
                  <Link to="/login" search={{ redirect: "/my-enquiries" }}>
                    <LogIn className="mr-2 size-4" />
                    Sign In to My Enquiries
                  </Link>
                </Button>
              </div>

              <div className="mt-6 rounded-xl border border-border bg-surface p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  Optional: send a direct copy or copy your enquiry details below.
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <a href={fallbackSubmitted.mailtoUrl}>
                      <Mail className="size-3.5" aria-hidden="true" />
                      Send via Mail App
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <a href={fallbackSubmitted.gmailUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      Send via Gmail Web
                    </a>
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="h-9" onClick={copyEnquiryDetails}>
                    {copied ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                    {copied ? "Copied" : "Copy Details"}
                  </Button>
                </div>
              </div>

              <div className="mt-6">
                <Button variant="outline" className="h-10" onClick={() => setFallbackSubmitted(null)}>
                  Send another enquiry
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-foreground">Project &amp; support enquiry</h2>

                {!authLoading &&
                  (user ? (
                    <Link
                      to="/my-enquiries"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 px-3.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                    >
                      <FolderKanban className="size-3.5" aria-hidden="true" />
                      Signed in as {user.email} · View My Enquiries
                    </Link>
                  ) : (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">Already have an account?</span>
                      <Button asChild variant="outline" size="sm" className="h-8 rounded-full px-3.5">
                        <Link to="/login" search={{ redirect: "/contact" }}>
                          <LogIn className="mr-1.5 size-3.5" aria-hidden="true" />
                          Sign In
                        </Link>
                      </Button>
                    </div>
                  ))}
              </div>

              {authBannerError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                  <span>{authBannerError}</span>
                  <Button asChild size="sm" variant="outline" className="h-8 bg-white text-foreground">
                    <Link to="/login" search={{ redirect: "/contact" }}>
                      Sign In Instead
                    </Link>
                  </Button>
                </div>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="name" label="Full name" error={errors.name}>
                  <Input
                    id="name"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={100}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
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
                <Field id="email" label="Email address" error={errors.email}>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={255}
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="priya@acme.com"
                    aria-invalid={Boolean(errors.email)}
                    className="h-10"
                  />
                  {emailSuggestion && (
                    <p className="text-xs font-medium text-amber-700">
                      Did you mean{" "}
                      <button
                        type="button"
                        onClick={() => setEmailInput(emailSuggestion)}
                        className="underline"
                      >
                        {emailSuggestion}
                      </button>
                      ?
                    </p>
                  )}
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
                    {servicesCatalog.map((s) => (
                      <option key={s.slug} value={s.title}>
                        {s.title}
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

              {activeServiceObj &&
                (activeServiceObj.default_fee_amount ||
                  activeServiceObj.custom_qr_url ||
                  activeServiceObj.upi_id) && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-foreground">
                    <QrCode className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      <strong>{activeServiceObj.title}</strong> includes{" "}
                      {activeServiceObj.default_fee_amount && activeServiceObj.default_fee_amount > 0
                        ? `an active fee of ${formatInr(activeServiceObj.default_fee_amount)}`
                        : "a configured payment QR"}
                      . As soon as you submit, the QR payment screen &amp; UTR verification opens directly in My Enquiries.
                    </span>
                  </div>
                )}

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

              {!authLoading && !user && (
                <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
                  <div className="flex items-start gap-2.5">
                    <UserPlus className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Set an account password (email + password only)
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        No email verification step needed. Submitting creates your account with the email above and opens My Enquiries immediately.
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 max-w-sm">
                    <Field id="account-password" label="Account password" error={errors.password}>
                      <div className="relative">
                        <Input
                          id="account-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          required
                          minLength={6}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Minimum 6 characters"
                          aria-invalid={Boolean(errors.password)}
                          className="h-10 bg-white pr-10"
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </Field>
                  </div>
                </div>
              )}

              <Button type="submit" size="lg" className="h-11 w-full sm:w-auto" disabled={pending}>
                {pending ? (
                  user ? "Saving & opening My Enquiries..." : "Creating account & sending..."
                ) : (
                  <>
                    {user ? "Submit & Open My Enquiries" : "Submit & Open My Enquiries"}{" "}
                    <Send className="size-4" aria-hidden="true" />
                  </>
                )}
              </Button>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5 text-primary" aria-hidden="true" />
                Signed in via cookie-backed session. Redirects straight to My Enquiries after submitting.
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
            <h2 className="text-base font-semibold text-foreground">Inside My Enquiries</h2>
            <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">01</span>
                <span>Live status updates and direct 2-way chat with Nexora advisors.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">02</span>
                <span>Service-specific or custom payment QR code and UTR verification.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">03</span>
                <span>Double-verified delivery email and instant certificate access.</span>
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
