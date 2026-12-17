import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Send,
  UserPlus,
} from "lucide-react";
import { CourseBranchFields } from "@/components/site/CourseBranchFields";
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
  validateSearch: (
    search: Record<string, unknown>,
  ): { service?: string; type?: "project" | "training" } => ({
    ...(typeof search["service"] === "string" && search["service"].length > 0
      ? { service: search["service"] }
      : {}),
    ...(search["type"] === "project" || search["type"] === "training"
      ? { type: search["type"] }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "Contact Nexora Digital Solutions Private Limited" },
      {
        name: "description",
        content:
          "Reach out for custom software projects or enroll in startup guidance, workshops, and training programs — Noida, Uttar Pradesh, India.",
      },
      { property: "og:title", content: "Contact | Nexora Digital Solutions" },
      {
        property: "og:description",
        content: "Contact for Project or Training. We reply within one business day.",
      },
    ],
  }),
  component: ContactPage,
});

const FIELDS = ["name", "company", "email", "phone", "service", "budget", "message"] as const;
type FieldErrors = Partial<
  Record<(typeof FIELDS)[number] | "password" | "courseName" | "branchName", string>
>;

interface SubmittedState {
  enquiryType: "project" | "training";
  data: ContactInput;
  autoEmailSent: boolean;
  mailtoUrl: string;
  gmailUrl: string;
}

function isTrainingServiceTitle(title?: string): boolean {
  if (!title) return false;
  return /startup|training|workshop|bootcamp|mentor/i.test(title);
}

function ContactPage() {
  const { service: initialService, type: initialType } = Route.useSearch();
  const navigate = useNavigate();
  const send = useServerFn(submitEnquiry);
  const { user, session, loading: authLoading } = useAuthSession();

  const { data: catalogData } = useQuery({
    queryKey: ["public-services-catalog"],
    queryFn: () => getPublicServicesCatalog(),
    staleTime: 60_000,
  });

  const servicesCatalog = catalogData?.services ?? FALLBACK_CATALOG_SERVICES;

  const [enquiryType, setEnquiryType] = useState<"project" | "training">(
    initialType ?? (isTrainingServiceTitle(initialService) ? "training" : "project"),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submittedState, setSubmittedState] = useState<SubmittedState | null>(null);
  const [copied, setCopied] = useState(false);

  const matchedService =
    servicesCatalog.find((s) => s.title === initialService)?.title ?? initialService ?? "";
  const [selectedService, setSelectedService] = useState(matchedService);
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [courseName, setCourseName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (matchedService) {
      setSelectedService(matchedService);
    }
    if (initialType) {
      setEnquiryType(initialType);
    } else if (isTrainingServiceTitle(initialService)) {
      setEnquiryType("training");
    }
  }, [initialService, initialType, matchedService]);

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

  const selectedServiceItem = servicesCatalog.find((s) => s.title === selectedService);
  const isTraining = enquiryType === "training";
  const requiresPortal = isTraining || Boolean(selectedServiceItem?.auto_payment_enabled);

  const emailSuggestion = emailInput ? getSuggestedEmailCorrection(emailInput) : null;

  function selectEnquiryType(nextType: "project" | "training") {
    setEnquiryType(nextType);
    setErrors({});
    setAuthBannerError(null);
    if (nextType === "training" && !selectedService) {
      const trainingDefault = servicesCatalog.find((s) => isTrainingServiceTitle(s.title));
      if (trainingDefault) setSelectedService(trainingDefault.title);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBannerError(null);
    const form = event.currentTarget;
    const fd = new FormData(form);
    const raw = {
      enquiryType,
      courseName: isTraining && isTrainingServiceTitle(selectedService) ? courseName : "",
      branchName: isTraining && isTrainingServiceTitle(selectedService) ? branchName : "",
      ...Object.fromEntries(FIELDS.map((f) => [f, String(fd.get(f) ?? "")])),
    };

    const parsed = contactSchema.safeParse(raw);
    const nextErrors: FieldErrors = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
    }

    if (enquiryType === "training" && isTrainingServiceTitle(selectedService)) {
      if (!courseName) nextErrors.courseName = "Select your course / degree.";
      if (!branchName) nextErrors.branchName = "Select your branch / specialization.";
    }

    if (requiresPortal && !user && passwordInput.length < 6) {
      nextErrors.password = "Enter a password (at least 6 characters) for your client portal account.";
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

      if (requiresPortal && !user) {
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

      if (!accessToken || (!isTraining && !res?.autoPaymentActivated && !requiresPortal)) {
        const mailtoUrl = buildMailtoUrl(parsed.data, COMPANY.email);
        const gmailUrl = buildGmailComposeUrl(parsed.data, COMPANY.email);
        setSubmittedState({
          enquiryType,
          data: parsed.data,
          autoEmailSent: Boolean(res?.autoEmailSent),
          mailtoUrl,
          gmailUrl,
        });
        form.reset();
        setSelectedService("");
        toast.success("Enquiry received — we will contact you by email soon.");
        return;
      }

      toast.success(
        res?.autoPaymentActivated
          ? "Enquiry saved — opening My Enquiries with payment ready."
          : user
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
    if (!submittedState) return;
    const text = `To: ${COMPANY.email}\nSubject: ${formatEnquirySubject(submittedState.data)}\n\n${formatEnquiryBody(submittedState.data)}`;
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
        title="Tell us what you are building or learning"
        lead="Choose Contact for Project for direct engineering queries answered on email, or Contact for Training to access your live fee QR, UTR verification, training status, and certification workspace."
      />

      <section className="container-page grid gap-10 py-14 sm:py-16 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="surface-card p-6 sm:p-8 md:p-9">
          {submittedState ? (
            <div className="py-6 text-center sm:py-8" role="status">
              <CheckCircle2 className="mx-auto size-11 text-success" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-semibold text-foreground">
                {submittedState.enquiryType === "project"
                  ? "Project query sent — we will contact you on mail soon"
                  : "Enquiry received"}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                {submittedState.enquiryType === "project" ? (
                  <>
                    Thank you,{" "}
                    <span className="font-medium text-foreground">{submittedState.data.name}</span>.
                    Your project enquiry has been saved
                    {submittedState.autoEmailSent ? ` and mailed to ${COMPANY.email}` : ""}. Our
                    engineering team will reply to{" "}
                    <span className="font-medium text-foreground">{submittedState.data.email}</span>{" "}
                    soon.
                  </>
                ) : (
                  <>
                    Your training enquiry has been saved. Sign in with your email and password to
                    open My Enquiries.
                  </>
                )}
              </p>

              {submittedState.enquiryType === "training" && (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button asChild size="lg" className="min-h-[44px] rounded-full px-6">
                    <Link to="/login" search={{ redirect: "/my-enquiries" }}>
                      <LogIn className="mr-2 size-4" />
                      Sign In to My Enquiries
                    </Link>
                  </Button>
                </div>
              )}

              <div className="mt-6 rounded-xl border border-border bg-surface p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  Optional: send a direct copy via your email app or copy the details below.
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <a href={submittedState.mailtoUrl}>
                      <Mail className="size-3.5" aria-hidden="true" />
                      Send via Mail App
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="h-9">
                    <a href={submittedState.gmailUrl} target="_blank" rel="noopener noreferrer">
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

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {user && (
                  <Button asChild variant="outline" className="h-10">
                    <Link to="/my-enquiries">Open My Enquiries</Link>
                  </Button>
                )}
                <Button variant="outline" className="h-10" onClick={() => setSubmittedState(null)}>
                  Send another enquiry
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-foreground">
                  {isTraining ? "Training & startup support registration" : "Project enquiry"}
                </h2>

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
                    isTraining && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-muted-foreground">Already have an account?</span>
                        <Button asChild variant="outline" size="sm" className="h-8 rounded-full px-3.5">
                          <Link to="/login" search={{ redirect: "/contact?type=training" }}>
                            <LogIn className="mr-1.5 size-3.5" aria-hidden="true" />
                            Sign In
                          </Link>
                        </Button>
                      </div>
                    )
                  ))}
              </div>

              {authBannerError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                  <span>{authBannerError}</span>
                  <Button asChild size="sm" variant="outline" className="h-8 bg-white text-foreground">
                    <Link to="/login" search={{ redirect: "/contact?type=training" }}>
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

                {/* Purpose toggle positioned directly above Service dropdown */}
                <div className="space-y-2 sm:col-span-2">
                  <Label id="enquiry-type-label">What are you contacting us for?</Label>
                  <div
                    role="radiogroup"
                    aria-labelledby="enquiry-type-label"
                    className="grid gap-3 sm:grid-cols-2"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={enquiryType === "project"}
                      onClick={() => selectEnquiryType("project")}
                      className={`flex min-h-[60px] items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                        enquiryType === "project"
                          ? "border-primary bg-primary/5 ring-1 ring-primary/25"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          enquiryType === "project"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Briefcase className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <span className="block text-sm font-semibold text-foreground">
                          Contact for Project
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          Normal query — no account needed; we will contact you on email soon.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={enquiryType === "training"}
                      onClick={() => selectEnquiryType("training")}
                      className={`flex min-h-[60px] items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                        enquiryType === "training"
                          ? "border-primary bg-primary/5 ring-1 ring-primary/25"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          enquiryType === "training"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <GraduationCap className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <span className="block text-sm font-semibold text-foreground">
                          Contact for Training
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          Opens My Enquiries with QR payment, UTR, training status &amp; certificate.
                        </span>
                      </div>
                    </button>
                  </div>
                </div>

                <div className={isTraining ? "sm:col-span-2" : ""}>
                  <Field
                    id="service"
                    label={isTraining ? "Training or support program" : "Service area"}
                    optional
                    error={errors.service}
                  >
                    <select
                      id="service"
                      name="service"
                      className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      value={selectedService}
                      onChange={(e) => setSelectedService(e.target.value)}
                    >
                      <option value="">
                        {isTraining ? "Select a training or program area" : "Select an area"}
                      </option>
                      {servicesCatalog.map((s) => (
                        <option key={s.slug} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                {!isTraining && (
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
                )}

                {isTraining && isTrainingServiceTitle(selectedService) && (
                  <CourseBranchFields
                    courseName={courseName}
                    branchName={branchName}
                    onCourseChange={setCourseName}
                    onBranchChange={setBranchName}
                    courseError={errors.courseName}
                    branchError={errors.branchName}
                  />
                )}
              </div>

              {isTraining && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-[var(--surface)] px-4 py-2.5 text-xs text-muted-foreground">
                  <span>Enrolling in Startup &amp; Entrepreneurial Guide, Training &amp; Support?</span>
                  <Link to="/startup-guide" className="font-semibold text-primary hover:underline">
                    Open dedicated Startup Guide form →
                  </Link>
                </div>
              )}

              <Field
                id="message"
                label={isTraining ? "Training goals & background" : "How can we help?"}
                error={errors.message}
              >
                <Textarea
                  id="message"
                  name="message"
                  required
                  rows={5}
                  maxLength={2000}
                  placeholder={
                    isTraining
                      ? "Tell us about your startup stage, team training objectives, or certification program you are joining."
                      : "Describe the software system, workflow automation, or engineering deliverables you would like to discuss."
                  }
                  aria-invalid={Boolean(errors.message)}
                />
              </Field>

              {requiresPortal && !authLoading && !user && (
                <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
                  <div className="flex items-start gap-2.5">
                    <UserPlus className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Set an account password (email + password only)
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        No email verification step needed. Submitting creates your portal account with the email above and opens My Enquiries immediately.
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
                  requiresPortal
                    ? user
                      ? "Saving & opening My Enquiries..."
                      : "Creating account & opening portal..."
                    : "Sending enquiry..."
                ) : (
                  <>
                    {requiresPortal ? "Submit & Open My Enquiries" : "Send Project Enquiry"}{" "}
                    <Send className="size-4" aria-hidden="true" />
                  </>
                )}
              </Button>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {requiresPortal ? (
                  <>
                    <Lock className="size-3.5 text-primary" aria-hidden="true" />
                    Opens your cookie-authenticated My Enquiries workspace for payment QR, Training &amp; Certification.
                  </>
                ) : (
                  <>
                    <Mail className="size-3.5 text-primary" aria-hidden="true" />
                    Sent directly to our engineering desk — we will contact you by email soon.
                  </>
                )}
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
            <h2 className="text-base font-semibold text-foreground">
              {isTraining ? "Training & certification process" : "Project enquiry process"}
            </h2>
            {isTraining ? (
              <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-primary">01</span>
                  <span>Submit form to enter My Enquiries with live advisor chat.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-primary">02</span>
                  <span>Pay fee via UPI / custom QR and submit your UTR number.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-primary">03</span>
                  <span>Complete the Training stage, then receive your certificate by verified email.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-primary">01</span>
                  <span>We review your enquiry and technical architecture fit.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-primary">02</span>
                  <span>Our team contacts you on your email soon to schedule discovery.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-primary">03</span>
                  <span>You receive a clear timeline, deliverables outline, and quote.</span>
                </li>
              </ol>
            )}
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
