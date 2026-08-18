import arcjet, { shield, slidingWindow, detectBot } from "@arcjet/node";

const arcjetKey = process.env.ARCJET_KEY;

const arcjetMode = process.env.ARCJET_MODE === "DRY_RUN" ? "DRY_RUN" : "LIVE";

if (!arcjetKey) {
  throw new Error("ARCJET_KEY is not defined");
}

// HTTP protection
export const httpArcjet = arcjet({
  key: arcjetKey,

  rules: [
    shield({
      mode: arcjetMode,
    }),

    slidingWindow({
      mode: arcjetMode,
      interval: "60s",
      max: 100,
    }),

    detectBot({
      mode: arcjetMode,
      allow: ["CATEGORY:SEARCH_ENGINE", "CATEGORY:PREVIEW"],
    }),
  ],
});

// WebSocket protection
export const wsArcjet = arcjet({
  key: arcjetKey,

  rules: [
    shield({
      mode: arcjetMode,
    }),

    slidingWindow({
      mode: arcjetMode,
      interval: "60s",
      max: 100,
    }),

    detectBot({
      mode: arcjetMode,
      allow: ["CATEGORY:SEARCH_ENGINE", "CATEGORY:PREVIEW"],
    }),
  ],
});

// Express middleware
export function securityMiddleware() {
  return async (req, res, next) => {
    if (!httpArcjet) {
      return next();
    }

    try {
      const decision = await httpArcjet.protect(req);

      if (decision.isDenied()) {
        if (decision.reason.isRateLimit()) {
          return res.status(429).json({
            error: "Too many requests.",
          });
        }

        if (decision.reason.isBot()) {
          return res.status(403).json({
            error: "Bots are not allowed.",
          });
        }

        return res.status(403).json({
          error: "Access denied.",
        });
      }

      return next();
    } catch (error) {
      console.error("Arcjet middleware error:", error);

      return res.status(503).json({
        error: "Service Unavailable",
      });
    }
  };
}
