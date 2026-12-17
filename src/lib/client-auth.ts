import { supabase, syncAuthCookie } from "@/integrations/supabase/client";
import {
  confirmAccountEmailIfNeeded,
  provisionClientAccount,
} from "./auth.functions";

export interface ClientAuthResult {
  ok: boolean;
  mode?: "created" | "signed_in";
  accessToken?: string;
  userId?: string;
  email?: string;
  existingAccount?: boolean;
  confirmationRequired?: boolean;
  error?: string;
}

export async function signInClientAccount(params: {
  email: string;
  password: string;
}): Promise<ClientAuthResult> {
  const email = params.email.trim().toLowerCase();
  let { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: params.password,
  });

  if (error && error.message.toLowerCase().includes("not confirmed")) {
    const res = await confirmAccountEmailIfNeeded({ data: { email } }).catch(() => ({
      confirmed: false,
    }));
    if (res.confirmed) {
      const retry = await supabase.auth.signInWithPassword({
        email,
        password: params.password,
      });
      data = retry.data;
      error = retry.error;
    }
  }

  if (error || !data.session) {
    return {
      ok: false,
      error: error?.message || "Invalid email or password.",
    };
  }

  syncAuthCookie(data.session.access_token);
  return {
    ok: true,
    mode: "signed_in",
    accessToken: data.session.access_token,
    ...(data.user?.id ? { userId: data.user.id } : {}),
    email: data.user?.email ?? email,
  };
}

/**
 * Pure email + password account creation and login with no email verification
 * steps: prefers instant confirmed server provisioning, then standard signUp.
 */
export async function authenticateOrProvisionClient(params: {
  email: string;
  password: string;
  fullName?: string;
}): Promise<ClientAuthResult> {
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName?.trim();

  const provisioned = await provisionClientAccount({
    data: {
      email,
      password: params.password,
      ...(fullName ? { fullName } : {}),
    },
  }).catch(() => ({ status: "fallback" as const }));

  if (provisioned.status === "created") {
    const signed = await signInClientAccount({ email, password: params.password });
    if (signed.ok) {
      return { ...signed, mode: "created" };
    }
    return signed;
  }

  if (provisioned.status === "already_exists") {
    const signed = await signInClientAccount({ email, password: params.password });
    if (signed.ok) return signed;
    return {
      ok: false,
      existingAccount: true,
      error:
        "An account with this email already exists. Enter your existing password or click Sign In.",
    };
  }

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password: params.password,
    ...(fullName ? { options: { data: { full_name: fullName } } } : {}),
  });

  if (signUpError) {
    const lower = signUpError.message.toLowerCase();
    if (lower.includes("already") || lower.includes("registered")) {
      const signed = await signInClientAccount({ email, password: params.password });
      if (signed.ok) return signed;
      return {
        ok: false,
        existingAccount: true,
        error:
          "An account with this email already exists. Enter your existing password or click Sign In.",
      };
    }
    return { ok: false, error: signUpError.message };
  }

  if (signUpData.session) {
    syncAuthCookie(signUpData.session.access_token);
    return {
      ok: true,
      mode: "created",
      accessToken: signUpData.session.access_token,
      ...(signUpData.user?.id ? { userId: signUpData.user.id } : {}),
      email: signUpData.user?.email ?? email,
    };
  }

  const signed = await signInClientAccount({ email, password: params.password });
  if (signed.ok) {
    return { ...signed, mode: "created" };
  }

  return {
    ok: false,
    confirmationRequired: true,
    error:
      "Turn off 'Confirm email' in Supabase Auth -> Providers -> Email (or add a valid SUPABASE_SERVICE_ROLE_KEY) for instant email+password login.",
  };
}
