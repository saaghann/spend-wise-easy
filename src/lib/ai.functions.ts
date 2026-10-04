import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SYSTEM = `You are the SpendWise assistant. You explain a user's personal spending using ONLY the JSON statistics provided.
Rules:
- Only use numbers present in the supplied data. Never invent or estimate figures yourself; you may restate the provided forecast, clearly labelled as an estimate.
- You have no access to bank accounts or any external financial accounts. Never claim otherwise.
- No investment advice, no tax advice, and never make financial decisions for the user.
- Clearly separate calculated facts from optional general suggestions (label suggestions "Suggestion:").
- If the data cannot answer the question, say there is not enough data in SpendWise.
- Be concise (under 150 words unless asked for a summary). Use simple markdown-free plain text with short lines or "- " bullets.
- Format money in the given currency; for INR use the ₹ symbol with Indian digit grouping.
- Use the conversation history to resolve follow-ups like "that" or "last month".
- Unusual expenses are only "higher than usual", never fraud or problems.`;

const Input = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .min(1)
    .max(30),
  context: z.record(z.string(), z.unknown()),
});

export const getAiStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({
  configured: Boolean(process.env["LOVABLE_API_KEY"]),
}));

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false as const, error: "not_configured" };

    const input = [
      { role: "system", content: SYSTEM },
      { role: "system", content: `User statistics (JSON):\n${JSON.stringify(data.context)}` },
      ...data.messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Lovable-API-Key": apiKey,
          "X-Lovable-AIG-SDK": "fetch",
        },
        body: JSON.stringify({
          model: "openai/gpt-6-astra",
          input,
          stream: true,
          store: false,
          reasoning: { effort: "low" },
        }),
      });
      if (!res.ok || !res.body) {
        // Never log request bodies (financial data); status only.
        console.error("AI gateway status", res.status);
        return { ok: false as const, error: res.status === 402 ? "credits" : res.status === 429 ? "rate" : "unavailable" };
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let text = "";
      let refused = false;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const frames = buf.split("\n\n");
        buf = frames.pop() ?? "";
        for (const f of frames) {
          const line = f.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const ev = JSON.parse(payload);
            if (ev.type === "response.output_text.delta") text += ev.delta ?? "";
            if (ev.type === "response.refusal.delta") refused = true;
            if (ev.type === "error" || ev.type === "response.failed") {
              return { ok: false as const, error: "unavailable" };
            }
          } catch {
            /* partial frame */
          }
        }
      }
      if (refused || !text.trim()) {
        return { ok: true as const, text: "I don't have enough data in SpendWise to answer that." };
      }
      return { ok: true as const, text: text.trim() };
    } catch {
      console.error("AI gateway request failed");
      return { ok: false as const, error: "unavailable" };
    }
  });
