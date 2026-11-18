import { z } from "zod";

const monthSchema = z.string().regex(/^(?:19|20|21)\d{2}-(?:0[1-9]|1[0-2])$/, {
  message: "Month must use YYYY-MM format.",
});

export const assistantInputSchema = z.object({
  month: monthSchema,
  messages: z
    .array(
      z.object({
        role: z.literal("user"),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .min(1)
    .max(30),
});

export type AssistantInput = z.infer<typeof assistantInputSchema>;