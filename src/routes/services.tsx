import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero, SiteLayout } from "@/components/site/SiteLayout";
import {
  FALLBACK_CATALOG_SERVICES,
  getPublicServicesCatalog,
} from "@/lib/services.functions";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Services — Custom Software, Automation & Cloud | Nexora Digital" },
      {
        name: "description",
        content:
          "Custom software development, web and mobile apps, business automation, cloud infrastructure, product design, integration and ongoing technical support.",
      },
      { property: "og:title", content: "Services | Nexora Digital Solutions" },
      {
        property: "og:description",
        content:
          "Eight engineering services covering strategy, design, build, integration and long-term support.",
      },
    ],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  const { data } = useQuery({
    queryKey: ["public-services-catalog"],
    queryFn: () => getPublicServicesCatalog(),
    staleTime: 60_000,
  });

  const catalog = data?.services ?? FALLBACK_CATALOG_SERVICES;

  return (
    <SiteLayout>
      <PageHero
        title="Engineering services for measurable business outcomes"
        lead="Every engagement starts with the operational problem you need solved, not the tooling we want to demo. Below is what we build and what your team receives."
      >
        <div className="mt-8 flex flex-wrap gap-2">
          {catalog.map((s, i) => (
            <a
              key={s.slug}
              href={`#${s.slug}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <span className="font-mono text-xs font-semibold text-primary">
                {String(i + 1).padStart(2, "0")}
              </span>
              {s.title}
            </a>
          ))}
        </div>
      </PageHero>

      <div className="container-page divide-y divide-border">
        {catalog.map((service, i) => (
          <section
            key={service.slug}
            id={service.slug}
            className="scroll-mt-24 py-14 sm:py-16"
            aria-labelledby={`${service.slug}-heading`}
          >
            <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr]">
              <div>
                <span className="inline-flex rounded-md bg-secondary px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-primary">
                  SERVICE {String(i + 1).padStart(2, "0")}
                </span>
                <h2
                  id={`${service.slug}-heading`}
                  className="mt-3 text-2xl font-semibold text-foreground sm:text-3xl"
                >
                  {service.title}
                </h2>
                <p className="mt-4 leading-relaxed text-muted-foreground">{service.summary}</p>
                <h3 className="mt-6 text-sm font-semibold text-foreground">What it resolves</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{service.solves}</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {service.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-md border border-border bg-secondary px-2.5 py-1 font-mono text-xs font-medium text-secondary-foreground"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="surface-card p-6">
                  <h3 className="text-sm font-semibold text-foreground">Typical deliverables</h3>
                  <ul className="mt-4 space-y-3">
                    {service.deliverables.map((d) => (
                      <li key={d} className="flex gap-2.5 text-sm text-muted-foreground">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="surface-card flex flex-col justify-between p-6">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Example engagements</h3>
                    <ul className="mt-4 space-y-3">
                      {service.use_cases.map((u) => (
                        <li key={u} className="text-sm leading-relaxed text-muted-foreground">
                          {u}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Button asChild variant="outline" size="sm" className="mt-6 h-10 self-start">
                    <Link to="/contact" search={{ service: service.title }}>
                      Discuss this service <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="border-t border-border bg-surface py-16 text-foreground day-grid-bg">
        <div className="container-page text-center">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">
            Not sure which architecture fits best?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Describe the operational bottleneck and we will outline the shortest credible build path.
          </p>
          <Button asChild size="lg" className="mt-7 h-11 px-6 font-semibold">
            <Link to="/contact">Talk to Our Team</Link>
          </Button>
        </div>
      </section>
    </SiteLayout>
  );
}
