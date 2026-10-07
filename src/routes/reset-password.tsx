import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Set a new password — SpendWise" },
      { name: "description", content: "Choose a new password for your SpendWise account." },
      { property: "og:title", content: "Set a new password — SpendWise" },
      { property: "og:description", content: "Finish resetting your SpendWise password." },
    ],
  }),
  component: ResetPasswordPage,
});

type Status = "checking" | "ready" | "invalid" | "done";
const RECOVERY_FLAG = "spendwise.recovery";


function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("checking");
  const [invalidReason, setInvalidReason] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const url = new URL(window.location.href);
    const savedHash = sessionStorage.getItem("spendwise.recoveryHash");
    if (!url.hash && savedHash) url.hash = savedHash;
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const query = url.searchParams;

    // Remove tokens/codes from the address bar so they are never left visible or shared.
    const cleanUrl = () => {
      sessionStorage.removeItem("spendwise.recoveryHash");
      window.history.replaceState(null, "", url.pathname);
    };

    const fail = (reason: string) => {
      if (cancelled) return;
      sessionStorage.removeItem(RECOVERY_FLAG);
      setInvalidReason(reason);
      setStatus("invalid");
    };
    const ok = () => {
      if (cancelled) return;
      sessionStorage.setItem(RECOVERY_FLAG, "1");
      setStatus("ready");
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) ok();
    });

    (async () => {
      const errCode = hash.get("error_code") || query.get("error_code");
      const errDesc = hash.get("error_description") || query.get("error_description");
      if (errCode || errDesc) {
        cleanUrl();
        return fail(
          errCode === "otp_expired"
            ? "This reset link has expired or was already used. Please request a new one and open the newest email."
            : "This reset link is not valid. Please request a new one.",
        );
      }

      const tokenHash = query.get("token_hash");
      const code = query.get("code");
      try {
        if (tokenHash && query.get("type") === "recovery") {
          const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
          cleanUrl();
          if (error) return fail("This reset link has expired or was already used. Please request a new one.");
          return ok();
        }
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          cleanUrl();
          if (error) return fail("This reset link has expired or was already used. Please request a new one.");
          return ok();
        }
        // Implicit flow: the auth client reads #access_token…&type=recovery itself during init.
        const fromLink = hash.get("type") === "recovery";
        const { data } = await supabase.auth.getSession();
        if (fromLink) cleanUrl();
        if (data.session && (fromLink || sessionStorage.getItem(RECOVERY_FLAG))) return ok();
        fail("Open the password reset link from your newest email to continue.");
      } catch {
        fail("We couldn't verify your reset link. Please request a new one.");
      }
    })();

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      const m = error.message.toLowerCase();
      if (m.includes("different from the old")) return setError("Your new password must be different from your old one.");
      if (m.includes("weak") || m.includes("pwned") || m.includes("known"))
        return setError("That password is too weak or has appeared in a data leak. Please choose another.");
      return setError("Couldn't update your password. The link may have expired — request a new one.");
    }
    sessionStorage.removeItem(RECOVERY_FLAG);
    // End the recovery session so the user signs in fresh with the new password.
    await supabase.auth.signOut();
    setBusy(false);
    setPassword("");
    setConfirm("");
    setStatus("done");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="card-surface w-full max-w-sm p-5 sm:p-6">
        {status === "done" ? (
          <div className="text-center" role="status">
            <CheckCircle2 className="mx-auto size-10 text-primary" aria-hidden="true" />
            <h1 className="mt-3 text-xl font-bold">Password updated successfully.</h1>
            <p className="mt-1 text-sm text-muted-foreground">You can now log in with your new password.</p>
            <Button className="mt-5 min-h-11 w-full" onClick={() => navigate({ to: "/auth", replace: true })}>
              Log in
            </Button>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold">Set a new password</h1>
            {status === "checking" && (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Verifying your reset link…
              </p>
            )}
            {status === "invalid" && (
              <div className="mt-3 grid gap-4">
                <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{invalidReason}</p>
                <Button className="min-h-11" onClick={() => navigate({ to: "/auth", replace: true })}>
                  Request a new link
                </Button>
              </div>
            )}
            {status === "ready" && (
              <form onSubmit={submit} noValidate className="mt-5 grid gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="new-password">New password</Label>
                  <Input id="new-password" type="password" autoComplete="new-password" className="min-h-11" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="confirm-password">Confirm new password</Label>
                  <Input id="confirm-password" type="password" autoComplete="new-password" className="min-h-11" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                </div>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="min-h-11" disabled={busy}>
                  {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />} Update password
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  );
}
