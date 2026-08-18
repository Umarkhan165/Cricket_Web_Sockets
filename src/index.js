import express from "express";
import matchRoutes from "./routes/matches.js";
import http from "http";
import attachWebSockets from "./ws/server.js";
import "dotenv/config";
import { securityMiddleware } from "./arcjet.js";

const app = express();
const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "0.0.0.0";
const server = http.createServer(app);
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Welcome to the Cricket Live Score Server");
});

app.use(securityMiddleware());
app.use("/matches", matchRoutes);

const { broadcastMatchCreated } = attachWebSockets(server);
app.locals.broadcastMatchCreated = broadcastMatchCreated;

server.listen(PORT, HOST, () => {
  const baseUrl =
    HOST === "0.0.0.0" ? `http://localhost:${PORT}` : `http://${HOST}:${PORT}`;
  console.log(`Server is running at ${baseUrl}`);
  console.log(
    `WebScoket server is running on ${baseUrl.replace("http", "ws")}/ws`,
  );
});
