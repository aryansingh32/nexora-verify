import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const registerSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(128),
  fullName: z.string().trim().max(100).optional(),
});

/**
 * Provisions an immediately confirmed client user via Supabase Admin API when
 * available so clients sign in purely with email and password with zero email
 * verification steps.
 */
export const provisionClientAccount = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => registerSchema.parse(data))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const email = data.email.toLowerCase();
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: data.password,
        email_confirm: true,
        ...(data.fullName ? { user_metadata: { full_name: data.fullName } } : {}),
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
          // Ensure an existing account is confirmed so email+password login works immediately
          try {
            const { data: usersList } = await supabaseAdmin.auth.admin.listUsers({
              page: 1,
              perPage: 1000,
            });
            const match = usersList?.users?.find(
              (u) => u.email?.toLowerCase() === email,
            );
            if (match && !match.email_confirmed_at) {
              await supabaseAdmin.auth.admin.updateUserById(match.id, {
                email_confirm: true,
              });
            }
          } catch {
            // Optional auto-confirm
          }
          return { status: "already_exists" as const };
        }
        return { status: "fallback" as const, reason: error.message };
      }

      if (created?.user?.id) {
        return { status: "created" as const, userId: created.user.id };
      }
      return { status: "fallback" as const };
    } catch (err) {
      return {
        status: "fallback" as const,
        reason: err instanceof Error ? err.message : "Admin provisioning unavailable",
      };
    }
  });

const confirmEmailSchema = z.object({
  email: z.string().trim().email().max(255),
});

/**
 * Ensures an existing account can sign in with email + password even if
 * created while Confirm Email was enabled.
 */
export const confirmAccountEmailIfNeeded = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => confirmEmailSchema.parse(data))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const target = data.email.toLowerCase();
      const { data: usersList } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const match = usersList?.users?.find((u) => u.email?.toLowerCase() === target);
      if (match && !match.email_confirmed_at) {
        await supabaseAdmin.auth.admin.updateUserById(match.id, {
          email_confirm: true,
        });
        return { confirmed: true as const };
      }
      return { confirmed: false as const };
    } catch {
      return { confirmed: false as const };
    }
  });
