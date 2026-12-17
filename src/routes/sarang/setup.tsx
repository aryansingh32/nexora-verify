import { createFileRoute, Link } from '@tanstack/react-router';
import { ensureDemoAdmin } from '@/lib/bootstrap.functions';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Loader2, CheckCircle2, ShieldAlert } from 'lucide-react';

export const Route = createFileRoute('/sarang/setup')({
  head: () => ({
    meta: [
      { name: 'robots', content: 'noindex, nofollow, noarchive' },
      { title: 'System Setup' },
    ],
  }),
  component: AdminSetup,
});

function AdminSetup() {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSetup = async () => {
    setLoading(true);
    try {
      await ensureDemoAdmin();
      setDone(true);
      toast.success('Administrator initialization complete.');
    } catch (error: any) {
      toast.error(error.message || 'Failed to initialize administrator');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mb-2">Initial Setup</h1>
          <p className="text-slate-600 text-sm">Initialize the administrator account if none exists yet.</p>
        </div>

        {!done ? (
          <Button
            onClick={handleSetup}
            className="w-full h-10"
            disabled={loading}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Initialize Administrator
          </Button>
        ) : (
          <div className="text-center space-y-5">
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-lg flex items-start text-left">
              <CheckCircle2 className="h-5 w-5 mr-3 mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-medium text-sm">Setup complete</p>
                <p className="text-xs mt-1">Administrator initialization has finished.</p>
              </div>
            </div>

            <Link to="/sarang/login" className="block w-full">
              <Button className="w-full h-10">
                Proceed to Sign In
              </Button>
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
