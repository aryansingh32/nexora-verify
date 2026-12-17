import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Camera, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CourseBranchFields } from "@/components/site/CourseBranchFields";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import { useAuthSession } from "@/hooks/useAuthSession";
import { authenticateOrProvisionClient } from "@/lib/client-auth";
import { COMPANY } from "@/lib/company";
import { contactSchema, submitEnquiry } from "@/lib/contact.functions";
import { getSuggestedEmailCorrection } from "@/lib/email-validation";

export const Route = createFileRoute("/startup-guide")({
  head: () => ({
    meta: [
      { title: `Startup & Entrepreneurial Guide | ${COMPANY.shortName}` },
      {
        name: "description",
        content:
          "Apply for Nexora's Startup & Entrepreneurial Guide, Training and Support program. Select your course and branch, track progress, pay fees, and receive certification.",
      },
    ],
  }),
  component: StartupGuidePage,
});

type StartupFieldErrors = Partial<
  Record<"name" | "company" | "email" | "phone" | "courseName" | "branchName" | "message" | "password", string>
>;

function StartupGuidePage() {
  const navigate = useNavigate();
  const send = useServerFn(submitEnquiry);
  const { user, session, loading: authLoading } = useAuthSession();

  const [nameInput, setNameInput] = useState("");
  const [companyInput, setCompanyInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [courseName, setCourseName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<StartupFieldErrors>({});
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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

  const emailSuggestion = emailInput ? getSuggestedEmailCorrection(emailInput) : null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthBannerError(null);

    const parsed = contactSchema.safeParse({
      enquiryType: "startup",
      name: nameInput,
      company: companyInput,
      email: emailInput,
      phone: phoneInput,
      service: "Startup & Entrepreneurial Guide, Training & Support",
      courseName,
      branchName,
      message: messageInput,
    });

    const nextErrors: StartupFieldErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof StartupFieldErrors;
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
    }
    if (!courseName) nextErrors.courseName = "Select your course / degree.";
    if (!branchName) nextErrors.branchName = "Select your branch / specialization.";
    if (!user && passwordInput.length < 6) {
      nextErrors.password = "Enter a password (at least 6 characters).";
    }

    if (Object.keys(nextErrors).length > 0 || !parsed.success) {
      setErrors(nextErrors);
      toast.error("Please complete the highlighted fields.");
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
                "An account already exists with this email. Enter your existing password or sign in.",
            );
            toast.error("Existing account found — enter its password or sign in.");
            setPending(false);
            return;
          }
          setAuthBannerError(authResult.error || "Could not sign in or create account.");
          toast.error(authResult.error || "Authentication failed.");
          setPending(false);
          return;
        }
        accessToken = authResult.accessToken;
      }

      const res = await send({
        data: {
          ...parsed.data,
          ...(accessToken ? { accessToken } : {}),
        },
      });

      toast.success(
        res?.autoPaymentActivated
          ? "Application saved — payment QR is ready in My Enquiries."
          : "Application saved — opening My Enquiries.",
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

  return (
    <SiteLayout>
      <PageHero
        title="Startup & Entrepreneurial Guide, Training & Support"
        lead="Register with your academic course and branch to access personalized venture mentoring, structured engineering training, fee payment, and verified certification inside My Enquiries."
      />

      <section className="container-page grid gap-10 py-14 sm:py-16 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="rounded-xl border border-border bg-card p-6 sm:p-8 md:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <h2 className="text-lg font-semibold text-foreground">
              Startup program enrollment
            </h2>
            {!authLoading &&
              (user ? (
                <Link
                  to="/my-enquiries"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Signed in as {user.email} · View My Enquiries
                </Link>
              ) : (
                <Link
                  to="/login"
                  search={{ redirect: "/startup-guide" }}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Already enrolled? Sign in
                </Link>
              ))}
          </div>

          {authBannerError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              <span>{authBannerError}</span>
              <Button asChild size="sm" variant="outline" className="h-8 bg-white text-foreground">
                <Link to="/login" search={{ redirect: "/startup-guide" }}>
                  Sign In Instead
                </Link>
              </Button>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sg-name">Full name</Label>
                <Input
                  id="sg-name"
                  required
                  maxLength={100}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Aarav Verma"
                  aria-invalid={Boolean(errors.name)}
                  className="h-10"
                />
                {errors.name && (
                  <p role="alert" className="text-xs text-destructive">
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="sg-company">
                  College / Venture{" "}
                  <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="sg-company"
                  maxLength={120}
                  value={companyInput}
                  onChange={(e) => setCompanyInput(e.target.value)}
                  placeholder="Institute or Startup Name"
                  className="h-10"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sg-email">Email address</Label>
                <Input
                  id="sg-email"
                  type="email"
                  required
                  maxLength={255}
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="aarav@university.edu"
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
                {errors.email && (
                  <p role="alert" className="text-xs text-destructive">
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="sg-phone">
                  Phone{" "}
                  <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="sg-phone"
                  type="tel"
                  maxLength={40}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="h-10"
                />
              </div>

              <CourseBranchFields
                courseName={courseName}
                branchName={branchName}
                onCourseChange={setCourseName}
                onBranchChange={setBranchName}
                courseError={errors.courseName}
                branchError={errors.branchName}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sg-message">Startup idea or training goals</Label>
              <Textarea
                id="sg-message"
                required
                rows={4}
                maxLength={2000}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Share your entrepreneurial idea, skills you want to build, or what stage your venture is at."
                aria-invalid={Boolean(errors.message)}
              />
              {errors.message && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.message}
                </p>
              )}
            </div>

            {!authLoading && !user && (
              <div className="rounded-lg border border-border bg-[var(--surface)] p-4 sm:p-5">
                <p className="text-sm font-semibold text-foreground">
                  Set an account password
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Used with your email above so you enter My Enquiries immediately after submitting.
                </p>
                <div className="mt-3 max-w-sm space-y-1.5">
                  <Label htmlFor="sg-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="sg-password"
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
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p role="alert" className="text-xs text-destructive">
                      {errors.password}
                    </p>
                  )}
                </div>
              </div>
            )}

            <Button type="submit" size="lg" className="h-11 w-full rounded-lg sm:w-auto" disabled={pending}>
              {pending ? "Submitting application..." : "Submit & Continue to My Enquiries"}
              <ArrowRight className="ml-2 size-4" aria-hidden="true" />
            </Button>

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 text-primary" aria-hidden="true" />
              Redirects directly to My Enquiries with photo submission steps, QR payment, Training progress &amp; certificate verification.
            </p>
          </form>
        </div>

        <aside className="min-w-0 space-y-5">
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-base font-semibold text-foreground">Enrollment steps</h2>
            <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">01</span>
                <span>Submit your course, branch, and goals using the form.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">02</span>
                <span className="min-w-0 break-words">
                  Email your recent photograph to{" "}
                  <span className="break-all font-medium text-foreground">{COMPANY.email}</span> from
                  My Enquiries.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-primary">03</span>
                <span>Complete program fee QR payment, submit UTR, attend Training, and receive Certification.</span>
              </li>
            </ol>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Camera className="size-4 text-primary" aria-hidden="true" />
              <span>Photo Desk</span>
            </div>
            <p className="mt-2 leading-relaxed">
              Keep a passport-size photo ready — after submitting, My Enquiries includes a direct prompt to send it to{" "}
              <a href={`mailto:${COMPANY.email}`} className="break-all font-medium text-primary hover:underline">
                {COMPANY.email}
              </a>
              .
            </p>
            <div className="mt-4 border-t border-border pt-3 text-xs">
              <span className="inline-flex items-center gap-1.5 break-all">
                <Mail className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                {COMPANY.email}
              </span>
            </div>
          </div>
        </aside>
      </section>
    </SiteLayout>
  );
}
