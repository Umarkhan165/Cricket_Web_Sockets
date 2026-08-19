import { WebSocket, WebSocketServer } from "ws";
import { wsArcjet } from "../arcjet.js";
const matchSubscribers = new Map();
function subscribe(matchId, socket) {
  if (!matchSubscribers.has(matchId)) {
    matchSubscribers.set(matchId, new Set());
  }
  matchSubscribers.get(matchId).add(socket);
}
function unsubscribe(matchId, socket) {
  const subscribers = matchSubscribers.get(matchId);
  if (!subscribers) {
    return;
  }
  subscribers.delete(socket);
  if (subscribers.size === 0) {
    matchSubscribers.delete(matchId);
  }
}
function cleanupSubscriptions(socket) {
  for (const matchId of socket.subscriptions) {
    unsubscribe(matchId, socket);
  }
  socket.subscriptions.clear();
}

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

function broadcastToMatch(matchId, payload) {
  const subscribers = matchSubscribers.get(matchId);
  if (!subscribers || subscribers.size === 0) {
    return;
  }
  const message = JSON.stringify(payload);
  for (const subscribe of subscribers) {
    if (subscribe.readyState === WebSocket.OPEN) {
      subscribe.send(message);
    }
  }
}
function handleMessage(socket, data) {
  let message;
  try {
    message = JSON.parse(data.toString());
  } catch (error) {
    sendJson(socket, { type: "error", message: "Invalid JSON" });
    return;
  }
  if (message?.type === "subscribe" && Number.isInteger(message?.matchId)) {
    subscribe(message.matchId, socket);
    socket.subscriptions.add(message.matchId);
    sendJson(socket, { type: "subscribed", matchId: message.matchId });
    return;
  }
  if (message?.type === "unsubscribe" && Number.isInteger(message?.matchId)) {
    unsubscribe(message.matchId, socket);
    socket.subscriptions.delete(message.matchId);
    sendJson(socket, { type: "unsubscribed", matchId: message.matchId });
    return;
  }
  if (
    message?.type === "setSubscriptions" &&
    Array.isArray(message?.matchIds)
  ) {
    for (const matchId of message.matchIds) {
      const id = Number(matchId);
      if (Number.isInteger(id)) {
        subscribe(id, socket);
        socket.subscriptions.add(id);
      }
    }
    sendJson(socket, {
      type: "subscriptions",
      matchIds: Array.from(socket.subscriptions),
    });
    return;
  }
}
export default function attachWebSockets(server) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024 * 1024,
  });

  server.on("upgrade", async (req, socket, head) => {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    }

    if (wsArcjet) {
      try {
        const decision = await wsArcjet.protect(req);
        if (decision.isDenied()) {
          const status = decision.reason.isRateLimit() ? 429 : 403;
          const statusText = decision.reason.isRateLimit()
            ? "Too Many Requests"
            : "Forbidden";
          socket.write(
            `HTTP/1.1 ${status} ${statusText}\r\n` +
              `Connection: close\r\n` +
              `Content-Type: text/plain\r\n` +
              `\r\n` +
              `${statusText}\n`,
          );
          socket.destroy();
          return;
        }
      } catch (error) {
        console.error("Arcjet middleware error:", error);
        socket.write(
          `HTTP/1.1 503 Service Unavailable\r\n` +
            `Connection: close\r\n` +
            `Content-Type: text/plain\r\n` +
            `\r\n` +
            `Service Unavailable\n`,
        );
        socket.destroy();
        return;
      }
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (socket) => {
    sendJson(socket, { type: "welcome" });
    socket.subscriptions = new Set();
    socket.on("message", (data) => handleMessage(socket, data));
    socket.on("error", () => {
      socket.terminate();
    });
    socket.on("close", () => {
      cleanupSubscriptions(socket);
    });
  });

  function broadcastMatchCreated(match) {
    broadcast(wss, { type: "match_created", match });
  }
  function broadcastCommentary(matchId, commentary) {
    broadcastToMatch(matchId, { type: "commentary", data: commentary });
  }
  function broadcastScoreUpdate(matchId, score) {
    broadcastToMatch(matchId, { type: "score_update", matchId, data: score });
  }
  return { broadcastMatchCreated, broadcastCommentary, broadcastScoreUpdate };
}
