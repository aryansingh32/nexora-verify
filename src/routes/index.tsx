import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Cloud,
  Code2,
  Cog,
  Compass,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  Plug,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { AmbientMesh } from "@/components/site/AmbientMesh";
import { EngineeringWorkbench } from "@/components/site/EngineeringWorkbench";
import { RevealGroup } from "@/components/site/RevealGroup";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/hooks/useAuthSession";
import { CASE_STUDIES, COMPANY, PROCESS, SERVICES, STATS, WHY_US } from "@/lib/company";

const SERVICE_ICONS = [Code2, Smartphone, Cog, Cloud, LayoutDashboard, Sparkles, Plug, LifeBuoy];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nexora Digital Solutions — Custom Software, Automation & Startup Support" },
      {
        name: "description",
        content:
          "Nexora Digital Solutions Private Limited engineers custom software, web and mobile platforms, business automation, cloud infrastructure, and startup guidance & training.",
      },
      { property: "og:title", content: "Software systems built around your business" },
      {
        property: "og:description",
        content:
          "Custom software, web and mobile platforms, automation, cloud and startup support from Nexora Digital Solutions Private Limited.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { user, loading: authLoading } = useAuthSession();

  return (
    <SiteLayout>
      {/* 1. Light CGI Engineering Hero (Doomsday Gyroscopic Lattice + Vortex Shards) */}
      <section className="relative overflow-hidden border-b border-border bg-surface text-foreground day-grid-bg">
        <AmbientMesh density={72} variant="lattice" />

        <div className="container-page relative grid items-center gap-10 py-14 sm:py-18 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-24">
          <div className="reveal min-w-0">
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem]">
              Software systems engineered{" "}
              <span className="text-primary">around your business.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              We architect and ship custom software, web and mobile platforms, business automation,
              and cloud infrastructure — structured around how your teams actually operate.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Button asChild size="lg" className="h-11 px-6 font-semibold">
                <Link to="/contact">
                  Start a Project <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 bg-card px-6">
                <Link to="/services">Explore Services</Link>
              </Button>
            </div>

            <dl className="mt-10 grid grid-cols-2 gap-4 border-t border-border pt-7 sm:grid-cols-4 sm:gap-6">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="font-mono text-2xl font-semibold tabular-nums text-foreground sm:text-[1.7rem]">
                    {s.value}
                  </dd>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </dl>
          </div>

          <div className="reveal reveal-delay-1 relative min-w-0">
            <EngineeringWorkbench />
          </div>
        </div>
      </section>

      {/* 2. Daylight Engineering Capabilities */}
      <section className="relative border-b border-border bg-background py-16 sm:py-20 day-grid-bg" aria-labelledby="services-heading">
        <div className="container-page relative">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 id="services-heading" className="text-3xl font-semibold text-foreground sm:text-4xl">
                Engineering services, end to end
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-muted-foreground">
                One accountable senior team across system architecture, product design, build,
                integration, and production support.
              </p>
            </div>
            <Link
              to="/services"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start text-sm font-semibold text-primary transition-colors hover:underline md:self-auto"
            >
              Inspect deliverables <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <RevealGroup className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((service, i) => {
              const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length]!;
              return (
                <Link
                  key={service.slug}
                  to="/services"
                  hash={service.slug}
                  className="interactive-card h-full rounded-xl"
                >
                  <div className="interactive-card-surface surface-card flex h-full flex-col p-6">
                    <div className="flex items-center justify-between">
                      <span
                        className="grid size-10 place-items-center rounded-lg bg-secondary text-primary"
                        aria-hidden="true"
                      >
                        <Icon className="size-5" />
                      </span>
                      <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-semibold text-foreground">
                      {service.title}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {service.summary}
                    </p>
                    <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-3.5">
                      <span className="font-mono text-xs text-muted-foreground">
                        {service.tags[0]} · {service.tags[1]}
                      </span>
                      <ArrowRight className="size-4 text-primary" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </RevealGroup>
        </div>
      </section>

      {/* 3. Daylight Engineering Standards & Delivery Pipeline */}
      <section className="border-b border-border bg-surface py-16 sm:py-20" aria-labelledby="why-heading">
        <div className="container-page">
          <div className="grid gap-12 lg:grid-cols-[0.88fr_1.12fr] lg:items-start">
            <div>
              <h2 id="why-heading" className="text-3xl font-semibold text-foreground sm:text-4xl">
                Built for businesses that depend on software
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                We operate as a long-term engineering partner, not an outsourced ticket queue — with
                strict documentation, threat-modelled defaults, and maintainable architecture.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild variant="outline" className="h-10">
                  <Link to="/about">About Nexora</Link>
                </Button>
                <Button asChild className="h-10">
                  <Link to="/contact">Schedule Discovery</Link>
                </Button>
              </div>
            </div>

            <div className="surface-card divide-y divide-border overflow-hidden">
              {WHY_US.map((item, idx) => (
                <div
                  key={item.title}
                  className="flex flex-col gap-2 px-6 py-4.5 sm:flex-row sm:items-start sm:gap-5"
                >
                  <div className="flex items-center gap-2.5 sm:w-52 sm:shrink-0">
                    <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  <span className="hidden font-mono text-xs tabular-nums text-muted-foreground lg:ml-auto lg:inline">
                    0{idx + 1}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery Pipeline */}
          <div className="mt-16 border-t border-border pt-14" aria-labelledby="process-heading">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <h2 id="process-heading" className="text-2xl font-semibold text-foreground sm:text-3xl">
                A delivery pipeline without surprises
              </h2>
              <p className="font-mono text-xs text-muted-foreground">
                2-week sprint cadence · automated CI/CD
              </p>
            </div>

            <ol className="relative mt-10 grid gap-5 md:grid-cols-3 lg:grid-cols-5">
              {PROCESS.map((step) => (
                <li
                  key={step.step}
                  className="surface-card relative flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex rounded-md bg-secondary px-2 py-1 font-mono text-xs font-semibold tabular-nums text-primary">
                        STEP {step.step}
                      </span>
                      <span className="size-2 rounded-full bg-primary/40" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-foreground">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* 4. Daylight Representative Engagements */}
      <section className="bg-background py-16 sm:py-20" aria-labelledby="work-heading">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 id="work-heading" className="text-3xl font-semibold text-foreground sm:text-4xl">
                Representative production systems
              </h2>
              <p className="mt-3 text-base text-muted-foreground">
                Illustrative architectures across retail distribution, healthcare, education, and logistics.
              </p>
            </div>
          </div>

          <RevealGroup className="mt-10 grid gap-5 md:grid-cols-2">
            {CASE_STUDIES.map((cs) => (
              <article key={cs.name} className="interactive-card rounded-xl">
                <div className="interactive-card-surface surface-card flex h-full flex-col justify-between p-6 sm:p-7">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-wider text-primary">
                        <Boxes className="size-4" aria-hidden="true" />
                        {cs.sector}
                      </span>
                    </div>
                    <h3 className="mt-3.5 text-xl font-semibold text-foreground">
                      {cs.name}{" "}
                      <span className="font-normal text-muted-foreground">— {cs.subtitle}</span>
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{cs.body}</p>
                  </div>

                  <ul className="mt-6 flex flex-wrap gap-2">
                    {cs.outcomes.map((o) => (
                      <li
                        key={o}
                        className="rounded-full border border-border bg-secondary px-3 py-1 font-mono text-xs font-medium text-secondary-foreground"
                      >
                        {o}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* 5. Light CGI Closing Block: Startup & Entrepreneurial Guide, Training & Support */}
      <section
        id="startup-support"
        className="relative scroll-mt-16 overflow-hidden border-t border-border bg-surface py-16 text-foreground sm:py-24 day-grid-bg"
        aria-labelledby="startup-support-heading"
      >
        <AmbientMesh density={40} variant="constellation" />

        <div className="container-page relative">
          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div>
              <h2
                id="startup-support-heading"
                className="text-3xl font-semibold leading-[1.1] tracking-tight text-foreground sm:text-4xl lg:text-[2.6rem]"
              >
                Startup &amp; Entrepreneurial Guide, Training and Support
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Launching a venture takes disciplined engineering and capable operators. We guide
                founders from first architecture decisions through hands-on team training and ongoing
                production support.
              </p>
            </div>

            <div className="surface-card p-5 sm:p-6">
              <p className="font-mono text-xs font-semibold text-primary">
                // founder.launchpad
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Need an engineering partner, technical advisor, or practical team training for your
                startup? Enquiries route straight to our delivery team.
              </p>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <Button asChild size="sm" className="h-10 px-4 font-semibold">
                  <Link
                    to="/contact"
                    search={{ service: "Startup & Entrepreneurial Guide, Training & Support" }}
                  >
                    Request Startup Support <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="h-10 bg-background">
                  <a
                    href={`mailto:${COMPANY.email}?subject=${encodeURIComponent("Startup & Entrepreneurial Support Enquiry")}&body=${encodeURIComponent("Hi Nexora Team,\n\nI would like to discuss Startup & Entrepreneurial Guide, Training and Support:\n\nName:\nVenture / Company:\nStage:\nHow we can help:\n")}`}
                  >
                    <Mail className="size-3.5" aria-hidden="true" /> Email Direct
                  </a>
                </Button>
                {!authLoading && user && (
                  <Button asChild size="sm" variant="secondary" className="h-10">
                    <Link to="/my-enquiries">My Enquiries</Link>
                  </Button>
                )}
              </div>
            </div>
          </div>

          <RevealGroup className="mt-12 grid gap-5 md:grid-cols-3" delay={80}>
            <article className="interactive-card rounded-xl">
              <div className="interactive-card-surface surface-card h-full p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span
                    className="grid size-11 place-items-center rounded-xl bg-secondary text-primary"
                    aria-hidden="true"
                  >
                    <Compass className="size-5" />
                  </span>
                  <span className="font-mono text-xs font-medium text-muted-foreground">01 · GUIDE</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-foreground">
                  Venture &amp; Technical Guidance
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Practical architecture reviews, MVP scoping, and build-versus-buy trade-offs so you
                  ship the right product without burning capital unnecessarily.
                </p>
              </div>
            </article>

            <article className="interactive-card rounded-xl">
              <div className="interactive-card-surface surface-card h-full p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span
                    className="grid size-11 place-items-center rounded-xl bg-secondary text-primary"
                    aria-hidden="true"
                  >
                    <GraduationCap className="size-5" />
                  </span>
                  <span className="font-mono text-xs font-medium text-muted-foreground">02 · TRAINING</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-foreground">
                  Founder &amp; Team Training
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Hands-on technical workshops covering modern web engineering, cloud deployment
                  pipelines, security hygiene, and daily operational workflows.
                </p>
              </div>
            </article>

            <article className="interactive-card rounded-xl">
              <div className="interactive-card-surface surface-card h-full p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span
                    className="grid size-11 place-items-center rounded-xl bg-secondary text-primary"
                    aria-hidden="true"
                  >
                    <Handshake className="size-5" />
                  </span>
                  <span className="font-mono text-xs font-medium text-muted-foreground">03 · SUPPORT</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-foreground">
                  Ongoing Execution Support
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Dedicated engineering advisory, rapid troubleshooting, and iterative feature delivery
                  as your customers and operational needs grow.
                </p>
              </div>
            </article>
          </RevealGroup>
        </div>
      </section>
    </SiteLayout>
  );
}
