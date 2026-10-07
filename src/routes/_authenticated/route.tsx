import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { loadUserData } from "@/lib/cloud-data";
import { useDataLoaded } from "@/lib/store";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Password-recovery links that land on a protected page go to the reset page with their params intact.
    const h = window.location.hash;
    if (h.includes("type=recovery") || h.includes("error_code=")) {
      window.location.replace(`/reset-password${h}`);
      await new Promise(() => {});
    }
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const loaded = useDataLoaded();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    loadUserData(user.id).catch(() => setFailed(true));
  }, [user.id, attempt]);

  if (loaded) return <Outlet />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4" role="status" aria-live="polite">
      <div className="max-w-sm text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Wallet className="size-6" aria-hidden="true" />
        </span>
        {failed ? (
          <>
            <p className="mt-4 font-semibold">We couldn't load your data.</p>
            <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
            <Button className="mt-4 min-h-11" onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </Button>
          </>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Loading your SpendWise data…</p>
        )}
      </div>
    </div>
  );
}
