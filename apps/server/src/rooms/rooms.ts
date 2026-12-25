import {
  addBlock,
  seedDocument,
  type Person,
  type ServerMessage,
} from "@coherent/protocol";
import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import * as Y from "yjs";
import {
  FIRST_DOCUMENT,
  type Journal,
  type Storage,
} from "../persistence/journal.ts";

/** An open document and its connected clients. */
export type Room = {
  readonly id: string;
  readonly doc: Y.Doc;
  readonly journal: Journal;
  readonly windows: Set<WebSocket>;
  /** Presence per window, once announced. */
  readonly people: Map<WebSocket, Person>;
};

export type Rooms = { get: (documentId: string) => Room | undefined };

export function send(window: WebSocket, message: ServerMessage): void {
  window.send(JSON.stringify(message));
}

export function broadcast(room: Room, message: ServerMessage): void {
  for (const window of room.windows) send(window, message);
}

export function createRooms(storage: Storage): Rooms {
  const open = new Map<string, Room>();

  return {
    get: (id) => {
      const existing = open.get(id);
      if (existing) return existing;
      if (!storage.hasDocument(id)) return undefined;

      const journal = storage.journalFor(id);
      const room: Room = {
        id,
        doc: rebuildDocument(id, journal),
        journal,
        windows: new Set(),
        people: new Map(),
      };
      open.set(id, room);
      return room;
    },
  };
}

/** Replays the journal, or creates the initial content. */
function rebuildDocument(id: string, journal: Journal): Y.Doc {
  const doc = new Y.Doc();
  const savedEdits = journal.readAll();
  if (savedEdits.length === 0) {
    if (id === FIRST_DOCUMENT.id) seedDocument(doc);
    else addBlock(doc, { id: randomUUID(), kind: "paragraph", text: "" });
    journal.append(Y.encodeStateAsUpdate(doc));
  } else {
    for (const edit of savedEdits) Y.applyUpdate(doc, edit);
  }
  return doc;
}
