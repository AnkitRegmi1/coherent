import {
  ClientMessage,
  fromBase64,
  toBase64,
} from "@coherent/protocol";
import express from "express";
import { createServer, type IncomingMessage } from "node:http";
import { join } from "node:path";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import {
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import * as Y from "yjs";
import { aiRoutes } from "./ai/routes.ts";
import { openAiSettings } from "./ai/settings.ts";
import { documentRoutes } from "./documents/routes.ts";
import { historyRoutes } from "./history/routes.ts";
import { openStorage } from "./persistence/journal.ts";
import { proposalRoutes } from "./proposals/routes.ts";
import { isTrusted } from "./security.ts";
import { createRooms, send, type AwarenessChange, type Room } from "./rooms/rooms.ts";

const PORT = Number(process.env["PORT"] ?? 3001);
const HOST = process.env["HOST"] ?? "127.0.0.1";
const DATA_DIR = process.env["DATA_DIR"] ?? join(import.meta.dirname, "../data");
const WEB_FILES = join(import.meta.dirname, "../../web/dist");

const storage = openStorage(join(DATA_DIR, "coherent.sqlite"));

const rooms = createRooms(storage);

const aiSettings = openAiSettings(join(DATA_DIR, "ai-settings.json"));

// Which room each browser window is in.
const roomOf = new Map<WebSocket, Room>();

// Which cursors belong to each window, so they disappear when it closes.
const cursorsOf = new Map<WebSocket, Set<number>>();

function readMessage(data: RawData): ClientMessage | undefined {
  try {
    return ClientMessage.parse(JSON.parse(data.toString()));
  } catch {
    return undefined;
  }
}

/** The name this window goes by. It is not checked: there is no sign-in yet. */
function authorOf(window: WebSocket, room: Room): string | undefined {
  const states = room.awareness.getStates();
  for (const id of cursorsOf.get(window) ?? []) {
    const name: unknown = states.get(id)?.["user"]?.name;
    if (typeof name === "string") return name.trim().slice(0, 40) || undefined;
  }
  return undefined;
}

function handleMessage(window: WebSocket, message: ClientMessage) {
  if (message.type === "HELLO") {
    const room = rooms.get(message.documentId);
    if (!room || roomOf.has(window)) {
      send(window, { type: "ERROR", code: "CANNOT_JOIN" });
      return;
    }
    const missing = Y.encodeStateAsUpdate(
      room.doc,
      fromBase64(message.stateVector),
    );
    const snapshot = Y.encodeSnapshot(Y.snapshot(room.doc));
    send(window, { type: "SYNC", update: toBase64(missing), snapshot: toBase64(snapshot) });
    room.windows.add(window);
    roomOf.set(window, room);
    const { awareness } = room;
    const everyone = encodeAwarenessUpdate(awareness, [...awareness.getStates().keys()]);
    send(window, { type: "AWARENESS", update: toBase64(everyone) });
    console.log(`A window joined. Windows open: ${roomOf.size}`);
    return;
  }

  const room = roomOf.get(window);
  if (!room) throw new Error("This window has not joined a document");
  const { doc, journal, windows } = room;

  if (message.type === "AWARENESS") {
    const cursors = cursorsOf.get(window) ?? new Set();
    cursorsOf.set(window, cursors);
    const remember = ({ added }: AwarenessChange) => {
      for (const id of added) cursors.add(id);
    };
    room.awareness.on("update", remember);
    applyAwarenessUpdate(room.awareness, fromBase64(message.update), window);
    room.awareness.off("update", remember);
    return;
  }

  const edit = fromBase64(message.update);
  Y.decodeUpdate(edit); // Throws if the update is malformed.

  journal.append(edit, authorOf(window, room));
  send(window, { type: "SAVED", id: message.id });

  Y.applyUpdate(doc, edit);

  for (const other of windows) {
    if (other !== window) {
      send(other, { type: "SERVER_UPDATE", update: message.update });
    }
  }
}

const app = express();
app.use((request, response, next) => {
  if (isTrusted(request)) next();
  else response.status(403).json({ error: "NOT_ALLOWED" });
});
app.use(express.json());
app.use("/api", documentRoutes(storage));
app.use("/api", aiRoutes(aiSettings));
app.use("/api", historyRoutes(storage));
app.use("/api", proposalRoutes(rooms, storage, aiSettings.getProvider));
// The built page, if there is one. During development Vite serves it instead.
app.use(express.static(WEB_FILES));
const httpServer = createServer(app);

const server = new WebSocketServer({
  server: httpServer,
  maxPayload: 10 * 1024 * 1024,
  // WebSockets bypass CORS, so other origins must be rejected here.
  verifyClient: ({ req }: { req: IncomingMessage }) => isTrusted(req),
});

server.on("connection", (window) => {
  window.on("message", (data) => {
    const message = readMessage(data);
    if (!message) {
      send(window, { type: "ERROR", code: "INVALID_MESSAGE" });
      return;
    }
    try {
      handleMessage(window, message);
    } catch (error) {
      console.error("Could not apply a message:", error);
      send(window, { type: "ERROR", code: "INVALID_UPDATE" });
    }
  });
  window.on("error", (error) => console.error("Window error:", error.message));
  window.on("close", () => {
    const room = roomOf.get(window);
    if (room) {
      room.windows.delete(window);
      removeAwarenessStates(room.awareness, [...(cursorsOf.get(window) ?? [])], "left");
    }
    cursorsOf.delete(window);
    roomOf.delete(window);
    console.log(`A window left. Windows open: ${roomOf.size}`);
  });
});

httpServer.listen(PORT, HOST, () => {
  console.log(`Server ready on port ${PORT}`);
});
