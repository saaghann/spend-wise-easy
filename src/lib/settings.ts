import { useEffect } from "react";
import { createPersistentStore } from "./store";

export const CURRENCIES = [
  { code: "INR", symbol: "₹", locale: "en-IN" },
  { code: "USD", symbol: "$", locale: "en-US" },
  { code: "EUR", symbol: "€", locale: "de-DE" },
  { code: "GBP", symbol: "£", locale: "en-GB" },
  { code: "JPY", symbol: "¥", locale: "ja-JP" },
  { code: "AUD", symbol: "A$", locale: "en-AU" },
] as const;

export type Settings = {
  currency: string;
  darkMode: boolean;
  showDecimals: boolean;
  defaultPaymentMethod: string;
  defaultBudget: number;
};

const store = createPersistentStore<Settings>("spendwise.settings", {
  currency: "INR",
  darkMode: false,
  showDecimals: false,
  defaultPaymentMethod: "UPI",
  defaultBudget: 20000,
});

export const useSettings = () => store.use();
export const setSettings = (patch: Partial<Settings>) => store.set({ ...store.get(), ...patch });

export function currencySymbol(code?: string) {
  return (CURRENCIES.find((c) => c.code === (code ?? store.get().currency)) ?? CURRENCIES[0]).symbol;
}

export function formatMoney(amount: number, settings?: Settings) {
  const s = settings ?? store.get();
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
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);
}
