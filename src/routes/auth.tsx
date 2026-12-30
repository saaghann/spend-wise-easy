import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Wallet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { emailAddressSchema, MAX_EMAIL_LENGTH } from "@/lib/email-validation";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Log in — SpendWise" },
      { name: "description", content: "Log in or create your free SpendWise account to track your spending." },
      { property: "og:title", content: "Log in — SpendWise" },
      { property: "og:description", content: "Secure sign-in for your personal SpendWise finance dashboard." },
    ],
  }),
  component: AuthPage,
});

type Mode = "login" | "signup" | "forgot";

function friendly(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the link.";
  if (m.includes("already registered")) return "An account with this email already exists. Try logging in.";
  if (m.includes("password") && (m.includes("weak") || m.includes("pwned") || m.includes("least")))
    return "Please choose a stronger password (at least 8 characters).";
  if (m.includes("rate") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("fetch") || m.includes("network")) return "Network problem — check your connection and try again.";
  return "Something went wrong. Please try again.";
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/", replace: true });
    });
  }, [navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const parsedEmail = emailAddressSchema.safeParse(email);
    if (!parsedEmail.success) return setError("Please enter a valid email address.");
    const normalizedEmail = parsedEmail.data;
    if (mode !== "forgot" && password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (error) return setError(friendly(error.message));
        navigate({ to: "/", replace: true });
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim().slice(0, 80) } },
        });
        if (error) return setError(friendly(error.message));
        setNotice("Check your email to confirm your account, then log in.");
        setMode("login");
        setPassword("");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) return setError(friendly(error.message));
        toast.success("Password reset email sent.");
        setNotice("If an account exists for that email, we've sent a link to reset your password.");
      }
    } catch (err) {
      setError(friendly(err instanceof Error ? err.message : ""));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "login" ? "Log in" : mode === "signup" ? "Create your account" : "Reset your password";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Wallet className="size-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight">SpendWise</span>
        </div>
        <div className="card-surface p-5 sm:p-6">
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Enter your email and we'll send you a reset link."
              : "Your finances stay private to your account."}
          </p>
          <form onSubmit={submit} noValidate className="mt-5 grid gap-4">
            {mode === "signup" && (
              <div className="grid gap-1.5">
                <Label htmlFor="name">Display name (optional)</Label>
                <Input id="name" className="min-h-11" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" className="min-h-11" value={email} maxLength={MAX_EMAIL_LENGTH} autoComplete="email" required onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "forgot" && (
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  {mode === "login" && (
                    <button type="button" className="text-xs font-medium text-primary underline-offset-4 hover:underline" onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>
                      Forgot password?
                    </button>
                  )}
                </div>
                <Input id="password" type="password" className="min-h-11" value={password} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} onChange={(e) => setPassword(e.target.value)} />
              </div>
            )}
            {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            {notice && <p role="status" className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">{notice}</p>}
            <Button type="submit" className="min-h-11" disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {mode === "login" ? "Log in" : mode === "signup" ? "Sign up" : "Send reset link"}
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>New to SpendWise?{" "}
                <button type="button" className="font-medium text-primary hover:underline" onClick={() => { setMode("signup"); setError(""); setNotice(""); }}>Create an account</button></>
            ) : (
              <>Already have an account?{" "}
                <button type="button" className="font-medium text-primary hover:underline" onClick={() => { setMode("login"); setError(""); setNotice(""); }}>Log in</button></>
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
