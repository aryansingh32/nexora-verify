const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmai.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yhoo.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "outlok.com": "outlook.com",
  "outllok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "hotmal.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "icoud.com": "icloud.com",
  "icloud.con": "icloud.com",
  "protomail.com": "protonmail.com",
};

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function getSuggestedEmailCorrection(email: string): string | null {
  const normalized = normalizeEmail(email);
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0) return null;
  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  const fixedDomain = COMMON_DOMAIN_TYPOS[domain];
  return fixedDomain ? `${local}@${fixedDomain}` : null;
}

export interface DoubleVerifyEmailResult {
  ok: boolean;
  email: string;
  error?: string;
}

export function validateDoubleVerifiedEmail(
  primary: string,
  confirmation: string,
): DoubleVerifyEmailResult {
  const a = normalizeEmail(primary);
  const b = normalizeEmail(confirmation);

  if (!a || !BASIC_EMAIL_RE.test(a) || a.length > 255) {
    return { ok: false, email: a, error: "Enter a valid certificate delivery email address." };
  }

  const suggestion = getSuggestedEmailCorrection(a);
  if (suggestion) {
    return {
      ok: false,
      email: a,
      error: `Check domain spelling — did you mean ${suggestion}?`,
    };
  }

  if (!b) {
    return { ok: false, email: a, error: "Re-enter the email address to verify it matches." };
  }

  if (a !== b) {
    return {
      ok: false,
      email: a,
      error: "Both email entries must match identically before verification.",
    };
  }

  return { ok: true, email: a };
}
