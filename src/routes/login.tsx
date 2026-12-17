import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, Lock, Mail, UserCheck } from "lucide-react";
import { z } from "zod";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthSession } from "@/hooks/useAuthSession";
import { authenticateOrProvisionClient, signInClientAccount } from "@/lib/client-auth";
import { COMPANY } from "@/lib/company";

const searchSchema = z.object({
  redirect: z.string().optional(),
  mode: z.enum(["signin", "signup"]).optional(),
});

export const Route = createFileRoute("/login")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: `Client Sign In | ${COMPANY.shortName}` },
      {
        name: "description",
        content:
          "Sign in with email and password to track your project enquiries, chat with our advisors, pay fees, and access issued certificates.",
      },
    ],
  }),
  component: LoginPage,
});

function sanitizeRedirectPath(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/sarang")) {
    return "/my-enquiries";
  }
  return raw;
}

function LoginPage() {
  const search = useSearch({ from: "/login" });
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuthSession();

  const targetRedirect = sanitizeRedirectPath(search.redirect);
  const [mode, setMode] = useState<"signin" | "signup">(search.mode ?? "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      navigate({ to: targetRedirect as "/my-enquiries", replace: true });
    }
  }, [authLoading, navigate, targetRedirect, user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    const result =
      mode === "signin"
        ? await signInClientAccount({ email, password })
        : await authenticateOrProvisionClient({ email, password });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error || "Authentication failed. Please try again.");
      return;
    }

    navigate({ to: targetRedirect as "/my-enquiries", replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1 bg-[var(--surface)] py-12 sm:py-16 lg:py-20">
        <div className="container-page">
          <div className="mx-auto grid max-w-5xl items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5 lg:pt-4">
              <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {mode === "signin" ? "Sign in to My Enquiries" : "Create your client account"}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                Use your email and password to access enquiry updates, live advisor chat, payment QR codes with UTR verification, and certificates—no email verification step required.
              </p>

              <dl className="mt-8 space-y-4 border-t border-border pt-6 text-sm">
                <div className="flex items-start gap-3">
                  <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <dt className="font-semibold text-foreground">Instant email &amp; password access</dt>
                    <dd className="text-muted-foreground">
                      Cookie-backed session keeps you signed in across page reloads.
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <dt className="font-semibold text-foreground">Automatic account on enquiry</dt>
                    <dd className="text-muted-foreground">
                      Submitting an enquiry on the{" "}
                      <Link to="/contact" className="font-medium text-primary hover:underline">
                        contact form
                      </Link>{" "}
                      provisions your account immediately and opens My Enquiries.
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
                <div
                  role="tablist"
                  aria-label="Account mode"
                  className="mb-6 grid grid-cols-2 rounded-xl bg-muted p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signin"}
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                    }}
                    className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors ${
                      mode === "signin"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signup"}
                    onClick={() => {
                      setMode("signup");
                      setError(null);
                    }}
                    className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors ${
                      mode === "signup"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mb-5 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">Email Address</Label>
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="h-11"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="login-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={mode === "signin" ? "current-password" : "new-password"}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === "signin" ? "Enter your password" : "Minimum 6 characters"}
                        className="h-11 pr-11"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting}
                    size="lg"
                    className="mt-2 h-11 w-full rounded-full font-semibold"
                  >
                    <Lock className="mr-2 h-4 w-4" />
                    {submitting
                      ? mode === "signin"
                        ? "Signing in..."
                        : "Creating account..."
                      : mode === "signin"
                        ? "Sign In"
                        : "Create Account"}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </form>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 text-sm text-muted-foreground">
                  <span>Starting a new project or startup enquiry?</span>
                  <Link to="/contact" className="font-semibold text-primary hover:underline">
                    Submit an enquiry
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
