import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  Cloud,
  Code2,
  Cog,
  Compass,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  Plug,
  ShieldCheck,
  Smartphone,
  Sparkles,
  LifeBuoy,
  CheckCircle2,
} from "lucide-react";
import heroImage from "@/assets/hero-abstract.jpg";
import { Button } from "@/components/ui/button";
import { AmbientMesh } from "@/components/site/AmbientMesh";
import { SiteLayout } from "@/components/site/SiteLayout";
import { CASE_STUDIES, COMPANY, PROCESS, SERVICES, STATS, WHY_US } from "@/lib/company";

const SERVICE_ICONS = [Code2, Smartphone, Cog, Cloud, LayoutDashboard, Sparkles, Plug, LifeBuoy];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nexora Digital Solutions — Custom Software & Digital Transformation" },
      {
        name: "description",
        content:
          "Nexora Digital Solutions Private Limited delivers custom software, web and mobile platforms, business automation, cloud and digital transformation for growing businesses.",
      },
      { property: "og:title", content: "Digital solutions built around your business" },
      {
        property: "og:description",
        content:
          "Custom software, web and mobile apps, automation, cloud and digital transformation from Nexora Digital Solutions Private Limited.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 6, ry: px * 6 });
  };

  const resetHeroTilt = () => setTilt({ rx: 0, ry: 0 });

  return (
    <SiteLayout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: "var(--gradient-halo)" }}
          aria-hidden="true"
        />
        <AmbientMesh density={44} />
        <div className="container-page relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.05fr_1fr]">
          <div className="reveal">
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-[var(--shadow-xs)]">
              <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              {COMPANY.tagline}
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Digital solutions built <span className="text-gradient">around your business.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              We design and engineer custom software, web and mobile platforms, business automation,
              cloud infrastructure and end-to-end digital transformation programmes — shaped around how
              your teams actually work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/contact">
                  Start a Project <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/services">Explore Services</Link>
              </Button>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="font-display text-2xl font-semibold text-foreground">{s.value}</dd>
                  <p className="text-xs leading-snug text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </dl>
          </div>

          <div
            className="reveal relative"
            onPointerMove={handleHeroPointerMove}
            onPointerLeave={resetHeroTilt}
          >
            <div
              className="overflow-hidden rounded-2xl border border-border shadow-[var(--shadow-elevated)] transition-transform duration-300 ease-out will-change-transform"
              style={{
                transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
            >
              <img
                src={heroImage}
                alt="Abstract visualisation of connected digital systems"
                width={1408}
                height={1104}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="surface-card absolute -bottom-6 left-4 hidden w-72 border-slate-200/90 bg-card/95 p-4 backdrop-blur-sm sm:block">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                  // delivery.signal
                </p>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-success">
                  <span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden="true" />
                  active
                </span>
              </div>
              <p className="mt-2 font-mono text-xs leading-relaxed text-foreground">
                sprint: 2w · deploy: continuous · sla: 99.9%
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Trust bar */}
      <section className="border-b border-border bg-surface">
        <div className="container-page grid grid-cols-2 gap-6 py-10 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="text-center">
              <p className="font-display text-3xl font-semibold text-foreground md:text-4xl">
                {s.value}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
            </div>
          ))}

        </div>
      </section>

      {/* Services */}
      <section className="container-page py-20" aria-labelledby="services-heading">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Capabilities</p>
          <h2 id="services-heading" className="mt-4 text-3xl font-semibold text-foreground md:text-4xl">
            Engineering services, end to end
          </h2>
          <p className="mt-4 text-muted-foreground">
            One accountable team across strategy, design, build and long-term support.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((service, i) => {
            const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length]!;
            return (
              <Link
                key={service.slug}
                to="/services"
                hash={service.slug}
                className="surface-card group flex flex-col p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-elevated)]"
              >
                <span
                  className="grid size-10 place-items-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                  aria-hidden="true"
                >
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-foreground">{service.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {service.summary}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                  Learn more
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Why us */}
      <section className="border-y border-border bg-surface py-20" aria-labelledby="why-heading">
        <div className="container-page grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Why Nexora</p>
            <h2 id="why-heading" className="mt-4 text-3xl font-semibold text-foreground md:text-4xl">
              Built for businesses that need software to hold up
            </h2>
            <p className="mt-4 text-muted-foreground">
              We work as an engineering partner, not a vendor — with the same standards of rigour,
              documentation and security you would expect from an in-house team.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/about">About the company</Link>
            </Button>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {WHY_US.map((item) => (
              <li key={item.title} className="surface-card p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Process */}
      <section className="container-page py-20" aria-labelledby="process-heading">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">How we work</p>
          <h2 id="process-heading" className="mt-4 text-3xl font-semibold text-foreground md:text-4xl">
            A delivery process without surprises
          </h2>
        </div>
        <ol className="mt-12 grid gap-5 md:grid-cols-3 lg:grid-cols-5">
          {PROCESS.map((step) => (
            <li key={step.step} className="surface-card relative p-6">
              <span className="font-display text-sm font-semibold text-primary">{step.step}</span>
              <h3 className="mt-3 text-base font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Featured work */}
      <section className="border-y border-border bg-surface py-20" aria-labelledby="work-heading">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                Featured work
              </p>
              <h2 id="work-heading" className="mt-4 text-3xl font-semibold text-foreground md:text-4xl">
                Representative engagements
              </h2>
            </div>

          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {CASE_STUDIES.map((cs) => (
              <article key={cs.name} className="surface-card p-7">
                <div className="flex items-center gap-2">
                  <Boxes className="size-4 text-primary" aria-hidden="true" />
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {cs.sector}
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-semibold text-foreground">
                  {cs.name} <span className="text-muted-foreground">— {cs.subtitle}</span>
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{cs.body}</p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {cs.outcomes.map((o) => (
                    <li
                      key={o}
                      className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
                    >
                      {o}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page py-20">
        <div
          className="relative overflow-hidden rounded-3xl px-8 py-14 text-center text-primary-foreground shadow-[var(--shadow-elevated)] md:px-16"
          style={{ backgroundImage: "var(--gradient-primary)" }}
        >
          <ShieldCheck className="mx-auto size-8 opacity-90" aria-hidden="true" />
          <h2 className="mt-5 text-3xl font-semibold md:text-4xl">
            Have a digital challenge? Let&apos;s build the right solution.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base opacity-90">
            Tell us where the friction is. We will come back with a clear view of scope, sequence and
            what it takes to deliver.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-8">
            <Link to="/contact">
              Talk to Our Team <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Startup & Entrepreneurial Guide, Training & Support */}
      <section
        className="relative overflow-hidden border-t border-border bg-surface py-20"
        aria-labelledby="startup-support-heading"
      >
        <AmbientMesh density={32} />
        <div className="container-page relative">
          <div className="max-w-2xl">
            <h2
              id="startup-support-heading"
              className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl"
            >
              Startup &amp; Entrepreneurial Guide, Training and Support
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Building a new venture takes more than code. We partner with founders and early-stage
              teams to shape technical strategy, train operators, and support every stage from first
              prototype to scale.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <div className="surface-card group p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-elevated)]">
              <span
                className="grid size-11 place-items-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                aria-hidden="true"
              >
                <Compass className="size-5" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-foreground">
                Venture &amp; Technical Guidance
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                Practical architecture reviews, MVP scoping, and build-versus-buy decisions so you
                ship the right product without burning runway.
              </p>
            </div>

            <div className="surface-card group p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-elevated)]">
              <span
                className="grid size-11 place-items-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                aria-hidden="true"
              >
                <GraduationCap className="size-5" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-foreground">
                Founder &amp; Team Training
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                Hands-on workshops covering modern web systems, cloud operations, security hygiene,
                and product workflows tailored to your team.
              </p>
            </div>

            <div className="surface-card group p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-elevated)]">
              <span
                className="grid size-11 place-items-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                aria-hidden="true"
              >
                <Handshake className="size-5" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-foreground">
                Ongoing Execution Support
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                Dedicated advisory, rapid troubleshooting, and iterative engineering support as your
                customer base and operational needs grow.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-6 py-5 shadow-[var(--shadow-xs)]">
            <p className="text-sm font-medium text-foreground">
              Launching a new product or mentoring an early-stage team?
            </p>
            <Button asChild size="sm">
              <Link to="/contact">
                Request Startup Support <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
