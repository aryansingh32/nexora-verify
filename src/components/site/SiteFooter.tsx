import { Link } from "@tanstack/react-router";
import { Mail, MapPin } from "lucide-react";
import { useAuthSession } from "@/hooks/useAuthSession";
import { COMPANY, SERVICES } from "@/lib/company";
import { Logo } from "./Logo";

export function SiteFooter() {
  const { user, loading: authLoading } = useAuthSession();

  return (
    <footer className="border-t border-border bg-surface">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:pr-10">
          <Logo />
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
            {COMPANY.description}
          </p>
          <div className="mt-5 flex flex-col gap-2 text-sm text-muted-foreground">
            <a
              href={`mailto:${COMPANY.email}`}
              className="inline-flex items-center gap-2 font-medium text-foreground transition-colors hover:text-primary"
            >
              <Mail className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{COMPANY.email}</span>
            </a>
            <p className="inline-flex items-center gap-2">
              <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{COMPANY.address}</span>
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-foreground">Engineering</h2>
          <ul className="mt-4 space-y-2.5">
            {SERVICES.slice(0, 5).map((s) => (
              <li key={s.slug}>
                <Link
                  to="/services"
                  hash={s.slug}
                  className="inline-block py-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {s.title}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/services" className="inline-block py-0.5 text-sm font-medium text-primary hover:underline">
                All services
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-foreground">Company</h2>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link to="/" className="inline-block py-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
                Home
              </Link>
            </li>
            <li>
              <Link to="/about" className="inline-block py-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
                About Nexora
              </Link>
            </li>
            <li>
              <Link
                to="/"
                hash="startup-support"
                className="inline-block py-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                Startup Guide &amp; Training
              </Link>
            </li>
            <li>
              <Link to="/contact" className="inline-block py-0.5 text-sm font-medium text-primary hover:underline">
                Contact &amp; Enquiries
              </Link>
            </li>
            {!authLoading &&
              (user ? (
                <li>
                  <Link
                    to="/my-enquiries"
                    className="inline-block py-0.5 text-sm font-semibold text-primary hover:underline"
                  >
                    My Enquiries
                  </Link>
                </li>
              ) : (
                <li>
                  <Link
                    to="/login"
                    search={{ redirect: "/my-enquiries" }}
                    className="inline-block py-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Client Sign In
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {COMPANY.name}. All rights reserved.</p>
          <p className="font-mono">{COMPANY.hours}</p>
        </div>
      </div>
    </footer>
  );
}
