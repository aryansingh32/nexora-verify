import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, syncAuthCookie } from "@/integrations/supabase/client";

export function useAuthSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      syncAuthCookie(data.session?.access_token);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      syncAuthCookie(nextSession?.access_token);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    syncAuthCookie(null);
    setSession(null);
  };

  return {
    session,
    user: (session?.user ?? null) as User | null,
    loading,
    signOut,
  };
}
