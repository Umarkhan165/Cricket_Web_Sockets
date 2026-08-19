import express from "express";
import cors from "cors";
import http from "http";
import "dotenv/config";
import matchRoutes from "./routes/matches.js";
import commentaryRoutes from "./routes/commentary.js";
import attachWebSockets from "./ws/server.js";
import { securityMiddleware } from "./arcjet.js";

const app = express();
const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "0.0.0.0";
const server = http.createServer(app);

// CORS configuration supporting dynamic local dev ports and production client URLs
// CORS configuration supporting dynamic local dev ports and production client URLs
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, Postman, server-to-server)
      if (!origin) return callback(null, true);

      // Matches any localhost or 127.0.0.1 port (5173, 5174, etc.)
      const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:[0-9]+)?$/.test(
        origin,
      );

      // Strip trailing slashes to ensure reliable string comparison
      const cleanOrigin = origin.replace(/\/$/, "");
      const cleanClientUrl = process.env.CLIENT_URL
        ? process.env.CLIENT_URL.trim().replace(/\/$/, "")
        : null;

      const isAllowedClient = cleanClientUrl && cleanOrigin === cleanClientUrl;

      if (isLocalhost || isAllowedClient) {
        return callback(null, true);
      }

      // Rejects origin safely without crashing the server
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());

app.get("/", (req, res) => {
  res.send("Welcome to the Cricket Live Score Server");
});

// app.use(securityMiddleware());
app.use("/matches", matchRoutes);
app.use("/matches/:id/commentary", commentaryRoutes);

const { broadcastMatchCreated, broadcastCommentary, broadcastScoreUpdate } =
  attachWebSockets(server);
app.locals.broadcastMatchCreated = broadcastMatchCreated;
app.locals.broadcastCommentary = broadcastCommentary;
app.locals.broadcastScoreUpdate = broadcastScoreUpdate;

server.listen(PORT, HOST, () => {
  const baseUrl =
    HOST === "0.0.0.0" ? `http://localhost:${PORT}` : `http://${HOST}:${PORT}`;
  console.log(`Server is running at ${baseUrl}`);
  console.log(
    `WebSocket server is running on ${baseUrl.replace("http", "ws")}/ws`,
  );
});
