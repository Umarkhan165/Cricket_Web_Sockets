import { Router } from "express";
import { desc } from "drizzle-orm";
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

matchRoutes.post("/create", async (req, res) => {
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
    res.status(500).json({
      message: "Error creating match",
      error: error.message,
    });
  }
});

export default matchRoutes;
