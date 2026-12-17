import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, FolderKanban, LogIn, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/hooks/useAuthSession";
import { Logo } from "./Logo";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/services", label: "Services" },
  { to: "/about", label: "About" },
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
    <header className="sticky top-0 z-50 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              activeProps={{ className: "bg-secondary text-foreground font-semibold" }}
              inactiveProps={{ className: "text-muted-foreground hover:text-foreground" }}
              className="inline-flex h-9 items-center rounded-md px-3.5 text-sm font-medium transition-colors hover:bg-secondary/80"
            >
              {item.label}
            </Link>
          ))}
          {!authLoading && user && (
            <Link
              to="/my-enquiries"
              activeProps={{ className: "bg-primary/10 text-primary font-semibold" }}
              inactiveProps={{ className: "text-primary hover:bg-primary/10" }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors"
            >
              <FolderKanban className="size-3.5" aria-hidden="true" />
              My Enquiries
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {!authLoading &&
            (user ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="h-9 px-3 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                Sign Out
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm" className="h-9 px-3.5">
                <Link to="/login" search={{ redirect: "/my-enquiries" }}>
                  <LogIn className="size-3.5" aria-hidden="true" />
                  Sign In
                </Link>
              </Button>
            ))}
          <Button asChild size="sm" className="h-9 px-4">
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
          className="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-secondary md:hidden"
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>

      {open && (
        <div id="mobile-nav" className="border-t border-border bg-background/98 md:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col gap-1.5 py-4">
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
                className="flex min-h-11 items-center gap-2 rounded-lg px-3.5 text-base font-semibold text-primary transition-colors hover:bg-primary/10"
              >
                <FolderKanban className="size-4" aria-hidden="true" />
                My Enquiries
              </Link>
            )}
            <div className="flex flex-col gap-2 pt-2">
              {!authLoading &&
                (user ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSignOut}
                    className="h-11 w-full text-base"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    Sign Out ({user.email})
                  </Button>
                ) : (
                  <Button asChild variant="outline" className="h-11 w-full text-base">
                    <Link
                      to="/login"
                      search={{ redirect: "/my-enquiries" }}
                      onClick={() => setOpen(false)}
                    >
                      <LogIn className="size-4" aria-hidden="true" />
                      Client Sign In
                    </Link>
                  </Button>
                ))}
              <Button asChild className="h-11 w-full text-base">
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
