// server.js  —  deploy this somewhere public (Render, Railway, Fly.io, a VPS...)
import http from "http";
import { WebSocketServer } from "ws";

const PORT = process.env.PORT || 8080;
const BOO_COOLDOWN_MS = 3000;          // min gap between boos per player

const games = new Map();               // playerId -> { socket, lastBoo }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/boo") {
    const id = url.searchParams.get("id");
    const entry = id && games.get(id);

    if (!entry) {
      res.writeHead(404, { "Content-Type": "text/html" });
      res.end("<h1>That player isn't online right now.</h1>");
      return;
    }
    const now = Date.now();
    if (now - entry.lastBoo < BOO_COOLDOWN_MS) {
      res.writeHead(429, { "Content-Type": "text/html" });
      res.end("<h1>Too soon — let them recover first. 👻</h1>");
      return;
    }
    entry.lastBoo = now;
    entry.socket.send("boo");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<h1>Boo sent! 👻 You can close this tab.</h1>");
    return;
  }

  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("boo relay up");
});

const wss = new WebSocketServer({ server, path: "/game" });

wss.on("connection", (socket, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const id = url.searchParams.get("id");
  if (!id) { socket.close(); return; }

  games.set(id, { socket, lastBoo: 0 });

  socket.on("close", () => {
    const entry = games.get(id);
    if (entry && entry.socket === socket) games.delete(id);  // don't clobber a reconnect
  });
  socket.on("message", () => {});   // ignore (used for keepalive pings)
});

server.listen(PORT, () => console.log(`Boo relay listening on ${PORT}`));