import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../db/db.js";
import { commentary } from "../db/schema.js";
import { matchIdParamSchema } from "../validation/matches.js";
import {
  createCommentarySchema,
  listCommentaryQuerySchema,
} from "../validation/commentary.js";

const commentaryRoutes = Router({ mergeParams: true });

commentaryRoutes.get("/", async (req, res) => {
  const paramParsed = matchIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid match ID format",
      errors: paramParsed.error.errors,
    });
  }

  const queryParsed = listCommentaryQuerySchema.safeParse(req.query);
  if (!queryParsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid query parameters",
      errors: queryParsed.error.errors,
    });
  }

  const MAX_LIMIT = 100;
  const limit = Math.min(queryParsed.data.limit ?? 100, MAX_LIMIT);
  const { id: matchId } = paramParsed.data;

  try {
    const data = await db
      .select()
      .from(commentary)
      .where(eq(commentary.matchId, matchId))
      .orderBy(desc(commentary.createdAt))
      .limit(limit);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Error fetching commentary:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching commentary",
      error: error.message,
    });
  }
});

commentaryRoutes.post("/", async (req, res) => {
  const matchIdParsed = matchIdParamSchema.safeParse(req.params);
  if (!matchIdParsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid match ID format",
      errors: matchIdParsed.error.errors,
    });
  }

  const bodyParsed = createCommentarySchema.safeParse(req.body);
  if (!bodyParsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid payload format",
      errors: bodyParsed.error.errors,
    });
  }

  const { id: matchId } = matchIdParsed.data;
  const {
    minutes,
    sequence,
    period,
    eventType,
    actor,
    team,
    message,
    metadata,
    tags,
  } = bodyParsed.data;

  // Safely parse period string to integer to align with DB column definition
  let parsedPeriod = undefined;
  if (period) {
    const p = parseInt(period, 10);
    if (!isNaN(p)) {
      parsedPeriod = p;
    }
  }

  try {
    const [inserted] = await db
      .insert(commentary)
      .values({
        matchId,
        minute: minutes,
        sequence,
        period: parsedPeriod,
        eventType,
        actor,
        team,
        message,
        metadata,
        tags,
      })
      .returning();
    if (res.app.locals.broadcastCommentary) {
      res.app.locals.broadcastCommentary(inserted.matchId, inserted);
    }

    return res.status(201).json({
      success: true,
      message: "Commentary created successfully",
      data: inserted,
    });
  } catch (error) {
    console.error("Error creating commentary:", error);
    return res.status(500).json({
      success: false,
      message: "Error creating commentary",
      error: error.message,
    });
  }
});

export default commentaryRoutes;
