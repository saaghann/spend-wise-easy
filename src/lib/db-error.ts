import { toast } from "sonner";

/** Show a human-readable error without leaking technical details. */
export function reportDbError(action: string, error: unknown) {
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  console.error(`[spendwise] ${action} failed`);
  toast.error(
    offline
      ? `Couldn't ${action} — you appear to be offline. Please check your connection.`
      : `Couldn't ${action}. Please try again.`,
  );
  void error;
}
