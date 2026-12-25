import {
  ClientMessage,
  fromBase64,
  toBase64,
  type ServerMessage,
} from "@coherent/protocol";
import express from "express";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { join } from "node:path";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import * as Y from "yjs";
import { createFakeAi } from "./ai/provider.ts";
import { documentRoutes } from "./documents/routes.ts";
import { openStorage } from "./persistence/journal.ts";
import { proposalRoutes } from "./proposals/routes.ts";
import { createRooms, type Room } from "./rooms/rooms.ts";

const PORT = 3001;
const ALLOWED_ORIGINS = ["http://localhost:5180", "http://127.0.0.1:5180"];

const DATABASE_FILE = join(import.meta.dirname, "../data/coherent.sqlite");

const storage = openStorage(DATABASE_FILE);

const rooms = createRooms(storage);

// Which room each browser window is in.
const roomOf = new Map<WebSocket, Room>();

function send(window: WebSocket, message: ServerMessage) {
  window.send(JSON.stringify(message));
}

function readMessage(data: RawData): ClientMessage | undefined {
  try {
    return ClientMessage.parse(JSON.parse(data.toString()));
  } catch {
    return undefined;
  }
}

/** Tells every window in a room who else is there. */
function sendPeople(room: Room) {
  for (const window of room.windows) {
    const others = [...room.people].filter(([other]) => other !== window);
    send(window, { type: "PEOPLE", people: others.map(([, person]) => person) });
  }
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
    send(window, { type: "SYNC", update: toBase64(missing) });
    room.windows.add(window);
    roomOf.set(window, room);
    console.log(`A window joined. Windows open: ${roomOf.size}`);
    return;
  }

  const room = roomOf.get(window);
  if (!room) throw new Error("This window has not joined a document");
  const { doc, journal, windows } = room;

  if (message.type === "PRESENCE") {
    const id = room.people.get(window)?.id ?? randomUUID();
    room.people.set(window, { id, name: message.name, blockId: message.blockId });
    sendPeople(room);
    return;
  }

  const edit = fromBase64(message.update);
  Y.decodeUpdate(edit); // Throws if the update is malformed.

  journal.append(edit);

  Y.applyUpdate(doc, edit);
  console.log("Received an edit");

  for (const other of windows) {
    if (other !== window) {
      send(other, { type: "SERVER_UPDATE", update: message.update });
    }
  }
}

const app = express();
app.use(express.json());
app.use("/api", documentRoutes(storage));
app.use("/api", proposalRoutes(rooms, createFakeAi()));
const httpServer = createServer(app);

const server = new WebSocketServer({
  server: httpServer,
  maxPayload: 1024 * 1024,
  // WebSockets bypass CORS, so other origins must be rejected here.
  verifyClient: ({ origin }: { origin?: string }) =>
    !origin || ALLOWED_ORIGINS.includes(origin),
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
      room.people.delete(window);
      sendPeople(room);
    }
    roomOf.delete(window);
    console.log(`A window left. Windows open: ${roomOf.size}`);
  });
});

httpServer.listen(PORT, "127.0.0.1", () => {
  console.log(`Server ready on port ${PORT}`);
});
