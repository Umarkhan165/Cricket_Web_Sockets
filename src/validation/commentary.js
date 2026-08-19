import { z } from "zod";

// Validate optional limit query parameter
export const listCommentaryQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(100).optional(),
});

// Validate the payload for creating new commentary
export const createCommentarySchema = z.object({
  minutes: z.coerce.number().int().nonnegative().optional(),
  sequence: z.coerce.number().int().optional(),
  period: z.string().optional(),
  eventType: z.string().optional(),
  actor: z.string().optional(),
  team: z.string().optional(),
  message: z.string().min(1, "Message is required"),
  metadata: z.record(z.any()).optional(),
  tags: z.array(z.string()).optional(),
});
