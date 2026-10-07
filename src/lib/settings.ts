import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { createStore } from "./store";
import { reportDbError } from "./db-error";

export const CURRENCIES = [
  { code: "INR", symbol: "₹", locale: "en-IN" },
  { code: "USD", symbol: "$", locale: "en-US" },
  { code: "EUR", symbol: "€", locale: "de-DE" },
  { code: "GBP", symbol: "£", locale: "en-GB" },
  { code: "JPY", symbol: "¥", locale: "ja-JP" },
  { code: "AUD", symbol: "A$", locale: "en-AU" },
] as const;

export type Settings = {
  displayName: string;
  currency: string;
  darkMode: boolean;
  showDecimals: boolean;
  defaultPaymentMethod: string;
  defaultBudget: number;
};

const DEFAULTS: Settings = {
  displayName: "",
  currency: "INR",
  darkMode: false,
  showDecimals: false,
  defaultPaymentMethod: "UPI",
  defaultBudget: 20000,
};

/** Dark mode is a per-device preference; everything else lives in the user's profile. */
const DARK_KEY = "spendwise.darkMode";

export const settingsStore = createStore<Settings>(DEFAULTS);

export const useSettings = () => settingsStore.use();

export function applyProfile(row: Record<string, unknown> | null) {
  const dark = typeof window !== "undefined" && window.localStorage.getItem(DARK_KEY) === "1";
  settingsStore.set({
    displayName: (row?.["display_name"] as string) ?? "",
    currency: (row?.["currency"] as string) ?? DEFAULTS.currency,
    showDecimals: Boolean(row?.["show_decimals"] ?? DEFAULTS.showDecimals),
    defaultPaymentMethod: (row?.["default_payment_method"] as string) ?? DEFAULTS.defaultPaymentMethod,
    defaultBudget: row?.["default_budget"] != null ? Number(row["default_budget"]) : DEFAULTS.defaultBudget,
    darkMode: dark,
  });
}

export function resetSettings() {
  const dark = settingsStore.get().darkMode;
  settingsStore.set({ ...DEFAULTS, darkMode: dark });
}

const COLUMN: Partial<Record<keyof Settings, string>> = {
  displayName: "display_name",
  currency: "currency",
  showDecimals: "show_decimals",
  defaultPaymentMethod: "default_payment_method",
  defaultBudget: "default_budget",
};

export async function setSettings(patch: Partial<Settings>) {
  const prev = settingsStore.get();
  settingsStore.set({ ...prev, ...patch });
  if (patch.darkMode !== undefined) {
    window.localStorage.setItem(DARK_KEY, patch.darkMode ? "1" : "0");
  }
  const row: Record<string, unknown> = {};
  (Object.keys(patch) as (keyof Settings)[]).forEach((k) => {
    const col = COLUMN[k];
    if (col) row[col] = patch[k];
  });
  if (Object.keys(row).length === 0) return true;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return false;
  const { error } = await supabase.from("profiles").upsert({ id: data.user.id, ...row });
  if (error) {
    settingsStore.set(prev);
    reportDbError("save your settings", error);
    return false;
  }
  return true;
}

export function currencySymbol(code?: string) {
  return (CURRENCIES.find((c) => c.code === (code ?? settingsStore.get().currency)) ?? CURRENCIES[0]).symbol;
}

export function formatMoney(amount: number, settings?: Settings) {
  const s = settings ?? settingsStore.get();
  const cur = CURRENCIES.find((c) => c.code === s.currency) ?? CURRENCIES[0];
  return new Intl.NumberFormat(cur.locale, {
    style: "currency",
    currency: cur.code,
    minimumFractionDigits: s.showDecimals ? 2 : 0,
    maximumFractionDigits: s.showDecimals ? 2 : 0,
  }).format(amount);
}

export function useDarkModeEffect() {
  const { darkMode } = useSettings();
  useEffect(() => {
    const stored = window.localStorage.getItem(DARK_KEY) === "1";
    if (stored !== settingsStore.get().darkMode) settingsStore.set({ ...settingsStore.get(), darkMode: stored });
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);
}
