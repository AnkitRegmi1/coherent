import { ClientMessage, fromBase64, toBase64, type LinkAccess } from "@coherent/protocol";
import { createDecoder, readVarUint } from "lib0/decoding";
import type { IncomingMessage, Server } from "node:http";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import {
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import * as Y from "yjs";
import type { ShareLinkStore } from "../persistence/shareLinks.ts";
import type { Owner } from "../security.ts";
import { send, type Room, type Rooms } from "./rooms.ts";

/** One browser window that has a document open. */
type Visitor = {
  readonly room: Room;
  readonly access: "owner" | LinkAccess;
  /** The link a guest came in with. */
  readonly shareToken?: string | undefined;
  /** The number of this window's cursor. */
  cursorId?: number;
};

export type Sync = {
  /** Sends away everyone who came in with this link. */
  disconnect: (shareToken: string) => void;
};

function readMessage(data: RawData): ClientMessage | undefined {
  try {
    return ClientMessage.parse(JSON.parse(data.toString()));
  } catch {
    return undefined;
  }
}

/** Whose cursor an update moves. Windows only ever send their own. */
function readCursorId(update: Uint8Array): number | undefined {
  const decoder = createDecoder(update);
  return readVarUint(decoder) === 1 ? readVarUint(decoder) : undefined;
}

/** The name to save with an edit. People choose their own, so guests are marked. */
function authorOf({ room, access, cursorId }: Visitor): string | undefined {
  const state = cursorId === undefined ? undefined : room.awareness.getStates().get(cursorId);
  const given: unknown = state?.["user"]?.name;
  const name = typeof given === "string" ? given.trim().slice(0, 40) : "";
  if (access === "owner") return name || undefined;
  return name === "" || name === "Guest" ? "A guest" : `${name} (guest)`;
}

type Options = { rooms: Rooms; shareLinks: ShareLinkStore; owner: Owner };

/** Live editing: keeps every open window of a document the same. */
export function startSync(server: Server, { rooms, shareLinks, owner }: Options): Sync {
  const visitors = new Map<WebSocket, Visitor>();

  function findAccess(
    documentId: string,
    shareToken: string | undefined,
    request: IncomingMessage,
  ): Visitor["access"] | undefined {
    // Someone with a link is always a guest, even the owner trying it out.
    if (shareToken === undefined) return owner.isOwner(request) ? "owner" : undefined;
    const shared = shareLinks.find(shareToken);
    return shared?.id === documentId ? shared.access : undefined;
  }

  function leave(window: WebSocket) {
    const visitor = visitors.get(window);
    if (!visitor) return;
    const { room, cursorId } = visitor;
    visitors.delete(window);
    room.windows.delete(window);
    if (cursorId !== undefined) removeAwarenessStates(room.awareness, [cursorId], "left");
    console.log(`A window left. Windows open: ${visitors.size}`);
  }

  function handleMessage(window: WebSocket, request: IncomingMessage, message: ClientMessage) {
    if (message.type === "HELLO") {
      const { documentId, shareToken } = message;
      const access = findAccess(documentId, shareToken, request);
      if (!access) {
        send(window, { type: "ERROR", code: "NO_ACCESS" });
        return;
      }
      const room = rooms.get(documentId);
      if (!room || visitors.has(window)) {
        send(window, { type: "ERROR", code: "CANNOT_JOIN" });
        return;
      }
      const missing = Y.encodeStateAsUpdate(room.doc, fromBase64(message.stateVector));
      const snapshot = Y.encodeSnapshot(Y.snapshot(room.doc));
      send(window, { type: "SYNC", update: toBase64(missing), snapshot: toBase64(snapshot) });
      room.windows.add(window);
      visitors.set(window, { room, access, shareToken });
      const { awareness } = room;
      const everyone = encodeAwarenessUpdate(awareness, [...awareness.getStates().keys()]);
      send(window, { type: "AWARENESS", update: toBase64(everyone) });
      console.log(`A window joined. Windows open: ${visitors.size}`);
      return;
    }

    const visitor = visitors.get(window);
    if (!visitor) throw new Error("This window has not joined a document");
    const { doc, journal, windows, awareness } = visitor.room;

    if (message.type === "AWARENESS") {
      const update = fromBase64(message.update);
      const cursorId = readCursorId(update);
      const taken = [...visitors].some(
        ([other, { room, cursorId: id }]) =>
          other !== window && room === visitor.room && id === cursorId,
      );
      // Nobody may rename or move another person's cursor.
      if (cursorId === undefined || taken || (visitor.cursorId ?? cursorId) !== cursorId) return;
      visitor.cursorId = cursorId;
      applyAwarenessUpdate(awareness, update, window);
      return;
    }

    if (visitor.access === "view") {
      send(window, { type: "ERROR", code: "VIEW_ONLY" });
      return;
    }
    const edit = fromBase64(message.update);
    Y.decodeUpdate(edit); // Throws if the update is malformed.

    journal.append(edit, authorOf(visitor));
    send(window, { type: "SAVED", id: message.id });

    Y.applyUpdate(doc, edit);

    for (const other of windows) {
      if (other !== window) {
        send(other, { type: "SERVER_UPDATE", update: message.update });
      }
    }
  }

  const sockets = new WebSocketServer({
    server,
    maxPayload: 10 * 1024 * 1024,
    // WebSockets bypass CORS, so other origins must be rejected here.
    verifyClient: ({ req }: { req: IncomingMessage }) => owner.mayAsk(req),
  });

  sockets.on("connection", (window, request) => {
    window.on("message", (data) => {
      const message = readMessage(data);
      if (!message) {
        send(window, { type: "ERROR", code: "INVALID_MESSAGE" });
        return;
      }
      try {
        handleMessage(window, request, message);
      } catch (error) {
        console.error("Could not apply a message:", error);
        send(window, { type: "ERROR", code: "INVALID_UPDATE" });
      }
    });
    window.on("error", (error) => console.error("Window error:", error.message));
    window.on("close", () => leave(window));
  });

  return {
    disconnect: (shareToken) => {
      for (const [window, visitor] of visitors) {
        if (visitor.shareToken !== shareToken) continue;
        // Leave first: a closing window can still send messages for a moment.
        leave(window);
        send(window, { type: "ERROR", code: "NO_ACCESS" });
        window.close();
      }
    },
  };
}
