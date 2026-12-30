import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppLayout, PageHeader } from "@/components/AppLayout";
import { ConfirmDialog } from "@/components/DeleteExpenseDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CURRENCIES, setSettings, useSettings } from "@/lib/settings";
import { clearExpenses, PAYMENT_METHODS, useExpenses } from "@/lib/expenses";
import { clearIncome, useIncome } from "@/lib/income";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/account.functions";
import { resetUserData } from "@/lib/cloud-data";
import { emailAddressSchema, MAX_EMAIL_LENGTH } from "@/lib/email-validation";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — SpendWise Preferences" },
      {
        name: "description",
        content: "Choose your currency, switch dark mode and clear your expense data.",
      },
      { property: "og:title", content: "Settings — SpendWise Preferences" },
      {
        property: "og:description",
        content: "Currency, display preferences, dark mode and data controls.",
      },
    ],
  }),
  component: SettingsPage,
});

function Row({
  htmlFor,
  label,
  hint,
  children,
}: {
  htmlFor?: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4">
      <div className="min-w-0">
        <Label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </Label>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SettingsPage() {
  const settings = useSettings();
  const expenses = useExpenses();
  const income = useIncome();
  const [confirmClear, setConfirmClear] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(settings.defaultBudget));
  const [budgetError, setBudgetError] = useState("");
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const removeAccount = useServerFn(deleteMyAccount);
  const [nameDraft, setNameDraft] = useState(settings.displayName);
  const [emailDraft, setEmailDraft] = useState(user.email ?? "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const saveProfile = async () => {
    const name = nameDraft.trim().slice(0, 80);
    const parsedEmail = emailAddressSchema.safeParse(emailDraft);
    if (!parsedEmail.success) {
      toast.error("Please enter a valid email address.");
      return;
    }
    const email = parsedEmail.data;
    setProfileBusy(true);
    let ok = true;
    if (name !== settings.displayName) ok = await setSettings({ displayName: name });
    if (ok && email !== user.email) {
      const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: window.location.origin });
      if (error) {
        ok = false;
        toast.error("Couldn't change your email. It may already be in use.");
      } else toast.success("Check both inboxes to confirm your new email address.");
    }
    setProfileBusy(false);
    if (ok) toast.success("Profile saved.");
  };

  const doDeleteAccount = async () => {
    setDeleting(true);
    try {
      const r = await removeAccount();
      if (!r.ok) throw new Error();
      resetUserData();
      await supabase.auth.signOut();
      toast.success("Your account has been deleted.");
      navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("Couldn't delete your account. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <AppLayout>
      <PageHeader title="Settings" subtitle="Personalise SpendWise to suit you." />

      <div className="grid max-w-2xl gap-4">
        <section className="card-surface p-4 sm:p-5" aria-labelledby="profile-heading">
          <h2 id="profile-heading" className="text-base font-semibold">Profile</h2>
          <p className="mt-1 text-sm text-muted-foreground">Only the basics — we never ask for more.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="display-name">Display name</Label>
              <Input id="display-name" className="min-h-11" maxLength={80} value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="profile-email">Email address</Label>
              <Input id="profile-email" type="email" autoComplete="email" maxLength={MAX_EMAIL_LENGTH} className="min-h-11" value={emailDraft} onChange={(e) => setEmailDraft(e.target.value)} />
            </div>
          </div>
          <Button className="mt-4 min-h-11 w-full sm:w-auto" onClick={saveProfile} disabled={profileBusy}>
            {profileBusy ? "Saving…" : "Save profile"}
          </Button>
        </section>

        <section className="card-surface px-4 py-1 sm:px-5">
          <h2 className="sr-only">Preferences</h2>
          <div className="divide-y divide-border">
            <Row
              htmlFor="currency"
              label="Currency"
              hint="Used everywhere amounts are shown, including charts."
            >
              <Select value={settings.currency} onValueChange={(v) => setSettings({ currency: v })}>
                <SelectTrigger id="currency" className="min-h-11 w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.symbol} {c.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
            <Row
              htmlFor="decimals"
              label="Show decimals"
              hint="Show paise or cents in every amount."
            >
              <Switch
                id="decimals"
                aria-label="Show decimals in amounts"
                checked={settings.showDecimals}
                onCheckedChange={(v) => setSettings({ showDecimals: v })}
              />
            </Row>
            <Row
              htmlFor="default-method"
              label="Default payment method"
              hint="Pre-selected whenever you add a new expense."
            >
              <Select
                value={settings.defaultPaymentMethod}
                onValueChange={(v) => setSettings({ defaultPaymentMethod: v })}
              >
                <SelectTrigger id="default-method" className="min-h-11 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
            <Row
              htmlFor="default-budget"
              label="Default monthly budget"
              hint="Used for any new month until you set a specific budget."
            >
              <div className="grid justify-items-end gap-1">
                <Input
                  id="default-budget"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="decimal"
                  className="min-h-11 w-32"
                  value={budgetDraft}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBudgetDraft(v);
                    const n = Number(v);
                    if (v.trim() === "" || Number.isNaN(n) || n < 0) {
                      setBudgetError("Budget must be 0 or greater.");
                    } else {
                      setBudgetError("");
                      setSettings({ defaultBudget: n });
                    }
                  }}
                />
                {budgetError && (
                  <p role="alert" className="text-xs text-destructive">
                    {budgetError}
                  </p>
                )}
              </div>
            </Row>
            <Row htmlFor="dark-mode" label="Dark mode" hint="Switch to a darker colour scheme.">
              <Switch
                id="dark-mode"
                aria-label="Enable dark mode"
                checked={settings.darkMode}
                onCheckedChange={(v) => setSettings({ darkMode: v })}
              />
            </Row>
          </div>
        </section>

        <section className="card-surface p-4 sm:p-5">
          <h2 className="text-base font-semibold">Data</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You currently have {expenses.length} saved expense{expenses.length === 1 ? "" : "s"}{" "}
            and {income.length} income entr{income.length === 1 ? "y" : "ies"}. Clearing removes
            them all, including the sample data. This cannot be undone.
          </p>
          <Button
            variant="destructive"
            className="mt-4 min-h-11 w-full sm:w-auto"
            onClick={() => setConfirmClear(true)}
            disabled={expenses.length === 0 && income.length === 0}
          >
            Clear all expense data
          </Button>
        </section>

        <section className="card-surface border-destructive/40 p-4 sm:p-5" aria-labelledby="delete-account-heading">
          <h2 id="delete-account-heading" className="text-base font-semibold">Delete Account</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Permanently remove your account ({user.email}) and all expenses, income and budgets.
          </p>
          <Button variant="destructive" className="mt-4 min-h-11 w-full sm:w-auto" onClick={() => setConfirmDeleteAccount(true)}>
            Delete account
          </Button>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Delete all expense data?"
        description="This will permanently remove all saved expenses."
        confirmLabel="Delete All"
        onConfirm={async () => {
          setConfirmClear(false);
          const [a, b] = await Promise.all([clearExpenses(), clearIncome()]);
          if (a && b) toast.success("All expenses deleted.");
        }}
      />

      <AlertDialog open={confirmDeleteAccount} onOpenChange={(o) => { if (!deleting) { setConfirmDeleteAccount(o); setDeleteText(""); } }}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes your SpendWise account and associated financial data. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="confirm-delete">Type DELETE to confirm</Label>
            <Input id="confirm-delete" className="min-h-11" autoComplete="off" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} />
          </div>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="min-h-11" disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" className="min-h-11" disabled={deleteText !== "DELETE" || deleting} onClick={doDeleteAccount}>
              {deleting ? "Deleting…" : "Delete account"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
