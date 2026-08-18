import { z } from "zod";

// Match status constants
export const MATCH_STATUS = {
  SCHEDULED: "scheduled",
  LIVE: "live",
  FINISHED: "finished",
};
1;
// Validate optional limit query parameter
export const listMatchesQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(100).optional(),
});

// Validate required id URL parameter
export const matchIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

// Validate the payload for creating a new match
export const createMatchSchema = z
  .object({
    sport: z.string().trim().min(1, "Sport is required"),
    homeTeam: z.string().trim().min(1, "Home team is required"),
    awayTeam: z.string().trim().min(1, "Away team is required"),
    startTime: z
      .string()
      .refine((dateString) => !isNaN(Date.parse(dateString)), {
        message: "startTime must be a valid ISO date string",
      }),
    endTime: z.string().refine((dateString) => !isNaN(Date.parse(dateString)), {
      message: "endTime must be a valid ISO date string",
    }),
    homeScore: z.coerce.number().int().nonnegative().optional(),
    awayScore: z.coerce.number().int().nonnegative().optional(),
  })
  .superRefine((data, ctx) => {
    // Both are valid dates if we reach here due to the refinements above
    const start = new Date(data.startTime).getTime();
    const end = new Date(data.endTime).getTime();

    if (end <= start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "endTime must be chronologically after startTime",
        path: ["endTime"],
      });
    }
  });

// Validate the payload for updating match scores
export const updateScoreSchema = z.object({
  homeScore: z.coerce.number().int().nonnegative(),
  awayScore: z.coerce.number().int().nonnegative(),
});
