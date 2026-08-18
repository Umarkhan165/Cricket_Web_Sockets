import { WebSocket, WebSocketServer } from "ws";
import { wsArcjet } from "../arcjet.js";
function sendJson(socket, payload) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}
function broadcast(wss, payload) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(payload));
    }
  });
}
export default function attachWebSockets(server) {
  const wss = new WebSocketServer({
    server,
    path: "/ws",
    maxPayload: 1024 * 1024,
  });
  wss.on("connection", async (socket, req) => {
    if (wsArcjet) {
      try {
        const decision = await wsArcjet.protect(req);
        if (decision.isDenied()) {
          const code = decision.reason.isRateLimit() ? 1013 : 1008;
          const reason = decision.reason.isRateLimit()
            ? "Rate limit Exceeded"
            : "Access Denied";
          socket.close(code, reason);
          return;
        }
      } catch (error) {
        console.error("Arcjet middleware error", error);
        socket.close(1011, "Service Security Error");
        return;
      }
    }
    sendJson(socket, { type: "welcome" });
    socket.on("error", console.error);
    socket.on("close", () => {
      console.log("Client disconnected");
    });
  });
  function broadcastMatchCreated(match) {
    broadcast(wss, { type: "match_created", match });
  }
  return { broadcastMatchCreated };
}
