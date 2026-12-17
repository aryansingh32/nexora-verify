import { createFileRoute, Outlet, Link, useNavigate, useRouter, useMatchRoute, useRouterState } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { useEffect, useState } from 'react';
import { LayoutDashboard, Users, Award, QrCode, ClipboardList, Inbox, Layers, LogOut, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/sarang')({
  head: () => ({
    meta: [
      { name: 'robots', content: 'noindex, nofollow, noarchive' },
      { title: 'Console' },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const navigate = useNavigate();
  const matchRoute = useMatchRoute();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      const isLoginOrSetup = pathname.includes('/sarang/login') || pathname.includes('/sarang/setup');
      if (!session && !isLoginOrSetup) {
        navigate({ to: '/sarang/login' });
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      const isLoginOrSetup = pathname.includes('/sarang/login') || pathname.includes('/sarang/setup');
      if (!session && !isLoginOrSetup) {
        navigate({ to: '/sarang/login' });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate({ to: '/sarang/login' });
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const isAuthPage = pathname.includes('/sarang/login') || pathname.includes('/sarang/setup');

  if (isAuthPage) {
    return <Outlet />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const navItems = [
    { to: '/sarang/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/sarang/enquiries', icon: Inbox, label: 'Enquiries' },
    { to: '/sarang/services', icon: Layers, label: 'Services & QRs' },
    { to: '/sarang/users', icon: Users, label: 'Users' },
    { to: '/sarang/certificates', icon: Award, label: 'Certificates' },
    { to: '/sarang/qr', icon: QrCode, label: 'QR Codes' },
    { to: '/sarang/verification-logs', icon: ClipboardList, label: 'Verification Logs' },
  ];

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-[#f8f9fc]">
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[260px] max-w-[85vw] flex-col border-r border-gray-200 bg-white transition-transform duration-300 lg:h-screen lg:w-[240px] lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-gray-100 px-4 lg:px-6">
          <img src="/logo.png" alt="NexoraVerify" className="h-8 w-auto max-w-[160px] object-contain" />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const isActive = matchRoute({ to: item.to });
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors lg:min-h-[40px] ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <item.icon
                  className={`mr-3 h-5 w-5 shrink-0 ${
                    isActive ? 'text-primary' : 'text-gray-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-gray-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 min-w-0 px-2">
            <p
              className="truncate text-sm font-medium text-gray-900"
              title={session?.user?.email || undefined}
            >
              {session?.user?.email}
            </p>
            <p className="text-xs text-gray-500">Administrator</p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] w-full justify-start border-red-200/80 text-red-600 hover:bg-red-50 hover:text-red-700 lg:min-h-[40px]"
            onClick={handleLogout}
          >
            <LogOut className="mr-2 h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </Button>
        </div>
      </aside>

      <main className="flex min-h-screen w-full min-w-0 flex-1 flex-col lg:pl-[240px]">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-gray-200 bg-white/95 px-3 backdrop-blur-sm sm:px-4 lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <Menu className="h-6 w-6" />
            </button>
            <img
              src="/logo.png"
              alt="NexoraVerify"
              className="h-7 w-auto max-w-[140px] shrink-0 object-contain sm:h-8"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="h-10 shrink-0 gap-1.5 border-red-200/80 px-3 text-xs font-medium text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>Sign Out</span>
          </Button>
        </header>

        <div className="min-w-0 flex-1 p-3 sm:p-4 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
