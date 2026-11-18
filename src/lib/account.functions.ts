import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Permanently delete the caller's own account and all their financial data. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deleteAccountData } = await import("@/lib/account-deletion.server");
    const ok = await deleteAccountData(userId, {
      deleteRows: async (table, ownerId) => {
        const { error } = await supabaseAdmin.from(table).delete().eq("user_id", ownerId);
        return { error };
      },
      deleteProfile: async (ownerId) => {
        const { error } = await supabaseAdmin.from("profiles").delete().eq("id", ownerId);
        return { error };
      },
      deleteAuthUser: async (ownerId) => {
        const { error } = await supabaseAdmin.auth.admin.deleteUser(ownerId);
        return { error };
      },
    });
    if (!ok) {
      console.error("account deletion failed");
      return { ok: false as const };
    }
    return { ok: true as const };
  });
