import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/db.js";
import { matches } from "../db/schema.js";
import {
  createMatchSchema,
  listMatchesQuerySchema,
} from "../validation/matches.js";
import { getMatchStatus } from "../utils/match-status.js";

const matchRoutes = Router();

matchRoutes.get("/", async (req, res) => {
  const parsed = listMatchesQuerySchema.safeParse(req.query);
  const Max_limit = 100;
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid payload error",
      error: parsed.error.errors,
    });
  }
  const limit = Math.min(parsed.data.limit ?? 50, Max_limit);
  try {
    const data = await db
      .select()
      .from(matches)
      .orderBy(desc(matches.startTime))
      .limit(limit);
    return res.status(200).json({
      success: true,
      data: data,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error fetching matches",
      error: error.message,
    });
  }
});

matchRoutes.post(["/", "/create"], async (req, res) => {
  const parsed = createMatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid payload error",
      error: parsed.error.errors,
    });
  }
  const { startTime, endTime, homeScore, awayScore } = parsed.data;
  try {
    const [event] = await db
      .insert(matches)
      .values({
        ...parsed.data,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        homeScore: homeScore ?? 0,
        awayScore: awayScore ?? 0,
        status: getMatchStatus(startTime, endTime),
      })
      .returning();

    if (res.app.locals.broadcastMatchCreated) {
      res.app.locals.broadcastMatchCreated(event);
    }

    return res.status(201).json({
      success: true,
      message: "Match created successfully",
      data: event,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error creating match",
      error: error.message,
    });
  }
});

matchRoutes.patch("/:id/score", async (req, res) => {
  const { id } = req.params;
  const { homeScore, awayScore } = req.body;

  if (typeof homeScore !== "number" || typeof awayScore !== "number") {
    return res.status(400).json({
      message: "homeScore and awayScore must be numbers",
    });
  }

  try {
    const [updatedMatch] = await db
      .update(matches)
      .set({ homeScore, awayScore })
      .where(eq(matches.id, Number(id)))
      .returning();

    if (!updatedMatch) {
      return res.status(404).json({ message: "Match not found" });
    }

    if (res.app.locals.broadcastScoreUpdate) {
      res.app.locals.broadcastScoreUpdate(updatedMatch);
    }

    return res.status(200).json({
      success: true,
      message: "Score updated successfully",
      data: updatedMatch,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error updating score",
      error: error.message,
    });
  }
});

export default matchRoutes;
