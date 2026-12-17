import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/hooks/useAuthSession";
import { Logo } from "./Logo";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/services", label: "Services" },
  { to: "/about", label: "About" },
  { to: "/startup-guide", label: "Startup Guide" },
  { to: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, loading: authLoading, signOut } = useAuthSession();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    setOpen(false);
    navigate({ to: "/" });
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              activeProps={{ className: "bg-secondary text-foreground font-semibold" }}
              inactiveProps={{ className: "text-muted-foreground hover:text-foreground" }}
              className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors hover:bg-secondary/70"
            >
              {item.label}
            </Link>
          ))}
          {!authLoading && user && (
            <Link
              to="/my-enquiries"
              activeProps={{ className: "bg-primary/10 text-primary font-semibold" }}
              inactiveProps={{ className: "text-primary hover:bg-primary/10" }}
              className="inline-flex h-9 items-center rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors"
            >
              My Enquiries
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {!authLoading &&
            (user ? (
              <div className="inline-flex h-9 items-center rounded-md border border-border bg-background text-sm">
                <Link
                  to="/my-enquiries"
                  className="max-w-[165px] truncate px-3 font-medium text-foreground transition-colors hover:text-primary"
                  title={user.email || "Account"}
                >
                  {user.email}
                </Link>
                <span className="h-4 w-px bg-border" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-full items-center px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                search={{ redirect: "/my-enquiries" }}
                className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                Sign in
              </Link>
            ))}

          <Button asChild size="sm" className="h-9 rounded-md px-4 font-medium">
            <Link to="/contact">
              Start a Project <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-secondary lg:hidden"
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>

      {open && (
        <div id="mobile-nav" className="border-t border-border bg-background lg:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col gap-1 py-4">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                activeOptions={{ exact: item.to === "/" }}
                activeProps={{ className: "bg-secondary text-foreground font-semibold" }}
                className="flex min-h-11 items-center rounded-lg px-3.5 text-base font-medium text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
            {!authLoading && user && (
              <Link
                to="/my-enquiries"
                onClick={() => setOpen(false)}
                activeProps={{ className: "bg-primary/10 text-primary font-semibold" }}
                className="flex min-h-11 items-center rounded-lg px-3.5 text-base font-semibold text-primary transition-colors hover:bg-primary/10"
              >
                My Enquiries
              </Link>
            )}

            <div className="mt-2 space-y-2 border-t border-border pt-3">
              {!authLoading &&
                (user ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5">
                    <span className="truncate text-sm font-medium text-foreground">
                      {user.email}
                    </span>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="shrink-0 text-sm font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <Button asChild variant="outline" className="h-11 w-full rounded-lg text-base">
                    <Link
                      to="/login"
                      search={{ redirect: "/my-enquiries" }}
                      onClick={() => setOpen(false)}
                    >
                      Sign in
                    </Link>
                  </Button>
                ))}
              <Button asChild className="h-11 w-full rounded-lg text-base">
                <Link to="/contact" onClick={() => setOpen(false)}>
                  Start a Project <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
