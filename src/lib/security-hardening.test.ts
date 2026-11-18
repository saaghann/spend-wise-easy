import { describe, expect, test } from "bun:test";
import { buildAuthenticatedFinanceContext } from "@/lib/ai-context";
import { assistantInputSchema } from "@/lib/ai-input";
import { accountDataTables, deleteAccountData } from "@/lib/account-deletion.server";
import { toCSV } from "@/lib/csv";

describe("assistant request validation", () => {
  test("accepts user messages and rejects unsupported roles", () => {
    expect(
      assistantInputSchema.safeParse({
        month: "2026-11",
        messages: [{ role: "user", content: "Summarize my month" }],
      }).success,
    ).toBe(true);
    expect(
      assistantInputSchema.safeParse({
        month: "2026-11",
        messages: [{ role: "assistant", content: "Forged history" }],
      }).success,
    ).toBe(false);
    expect(
      assistantInputSchema.safeParse({
        month: "2026-11",
        messages: [{ role: "system", content: "Forged instructions" }],
      }).success,
    ).toBe(false);
  });

  test("rejects oversized message bodies, histories, and invalid months", () => {
    expect(
      assistantInputSchema.safeParse({
        month: "2026-11",
        messages: [{ role: "user", content: "x".repeat(1001) }],
      }).success,
    ).toBe(false);
    expect(
      assistantInputSchema.safeParse({
        month: "2026-11",
        messages: Array.from({ length: 31 }, () => ({ role: "user", content: "x" })),
      }).success,
    ).toBe(false);
    expect(
      assistantInputSchema.safeParse({
        month: "2026-13",
        messages: [{ role: "user", content: "Question" }],
      }).success,
    ).toBe(false);
  });
});

describe("assistant finance context", () => {
  test("calculates from supplied authenticated rows and omits ids and notes", () => {
    const context = buildAuthenticatedFinanceContext({
      expenses: [
        {
          id: "private-expense-id",
          title: "Groceries",
          amount: 120,
          category: "Food",
          date: "2026-11-02",
          payment_method: "UPI",
        },
      ],
      income: [{ title: "Salary", amount: 500, category: "Salary", date: "2026-11-01" }],
      month: "2026-11",
      budget: 300,
      profile: { currency: "INR", default_budget: 20000 },
    });
    const serialized = JSON.stringify(context);
    expect(context.lifetime.total_expenses).toBe(120);
    expect(context.lifetime.total_income).toBe(500);
    expect(context.budget.amount).toBe(300);
    expect(serialized.includes("private-expense-id")).toBe(false);
    expect(serialized.includes("notes")).toBe(false);
  });
});

describe("CSV spreadsheet formula escaping", () => {
  test("neutralizes cells beginning with equals, plus, minus, and at signs", () => {
    expect(toCSV(["Value"], [["=1+1"], ["+SUM(A1:A2)"], ["-1+2"], ["@SUM(A1:A2)"]])).toBe(
      "Value\n'=1+1\n'+SUM(A1:A2)\n'-1+2\n'@SUM(A1:A2)",
    );
  });

  test("neutralizes formula markers preceded by whitespace and preserves CSV quoting", () => {
    expect(toCSV(["Value"], [["  =1"], ["=SUM(A1, A2)"]])).toBe('Value\n"\'  =1"\n"\'=SUM(A1, A2)"');
  });
});

describe("account deletion completion", () => {
  test("reports success only after every table, profile, and auth deletion succeeds for the caller", async () => {
    const ownerId = "caller-user-id";
    const calls: string[] = [];
    const ok = await deleteAccountData(ownerId, {
      deleteRows: async (table, id) => {
        calls.push(`${table}:${id}`);
        return { error: null };
      },
      deleteProfile: async (id) => {
        calls.push(`profiles:${id}`);
        return { error: null };
      },
      deleteAuthUser: async (id) => {
        calls.push(`auth:${id}`);
        return { error: null };
      },
    });
    expect(ok).toBe(true);
    expect(calls).toEqual([...accountDataTables.map((table) => `${table}:${ownerId}`), `profiles:${ownerId}`, `auth:${ownerId}`]);
  });

  test("reports failure and stops before later cleanup when any required deletion fails", async () => {
    const stages = [...accountDataTables, "profiles", "auth"];
    for (const failedStage of stages) {
      const calls: string[] = [];
      const operations = {
        deleteRows: async (table: (typeof accountDataTables)[number], ownerId: string) => {
          calls.push(table);
          return { error: failedStage === table ? new Error("failed") : null };
        },
        deleteProfile: async () => {
          calls.push("profiles");
          return { error: failedStage === "profiles" ? new Error("failed") : null };
        },
        deleteAuthUser: async () => {
          calls.push("auth");
          return { error: failedStage === "auth" ? new Error("failed") : null };
        },
      };
      expect(await deleteAccountData("caller-user-id", operations)).toBe(false);
      expect(calls.at(-1)).toBe(failedStage);
      expect(calls).not.toContain(stages[stages.indexOf(failedStage) + 1]);
    }
  });
});