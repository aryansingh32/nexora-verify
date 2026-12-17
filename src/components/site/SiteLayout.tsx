import type { ReactNode } from "react";
import { AmbientMesh } from "./AmbientMesh";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-border bg-surface text-foreground day-grid-bg">
      <AmbientMesh density={38} variant="constellation" />
      <div className="container-page relative py-14 sm:py-18 md:py-24">
        <h1 className="reveal max-w-3xl text-3xl font-semibold leading-[1.08] text-foreground sm:text-4xl md:text-5xl">
          {title}
        </h1>
        <p className="reveal reveal-delay-1 mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          {lead}
        </p>
        {children}
      </div>
    </section>
  );
}
