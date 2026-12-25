import {
  fromBase64,
  ServerMessage,
  toBase64,
  type ClientMessage,
  type Person,
} from "@coherent/protocol";
import * as Y from "yjs";

const SERVER_URL = "ws://127.0.0.1:3001";

export type Status = "connecting" | "connected" | "disconnected";

export type Connection = {
  getStatus: () => Status;
  subscribe: (listener: () => void) => () => void;
  close: () => void;
  /** Everyone else who has this document open. */
  getPeople: () => Person[];
  /** Announces our name and the block we are in. */
  setPresence: (name: string, blockId: string | null) => void;
};

/** Syncs a local Yjs document with the server. */
export function connect(doc: Y.Doc, documentId: string): Connection {
  const socket = new WebSocket(SERVER_URL);

  function send(message: ClientMessage) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  doc.on("update", (update: Uint8Array, origin: unknown) => {
    // Do not echo updates that came from the server.
    if (origin === "server") return;

    send({ type: "UPDATE", update: toBase64(update) });
  });

  socket.addEventListener("open", () => {
    send({
      type: "HELLO",
      documentId,
      stateVector: toBase64(Y.encodeStateVector(doc)),
    });
  });

  socket.addEventListener("message", (event) => {
    const message = ServerMessage.parse(JSON.parse(String(event.data)));
    if (message.type === "ERROR") {
      console.error("The server reported an error:", message.code);
      return;
    }
    if (message.type === "PEOPLE") {
      people = message.people;
      tellListeners();
      return;
    }
    Y.applyUpdate(doc, fromBase64(message.update), "server");
    if (message.type === "SYNC") {
      setStatus("connected");
      if (presence) send(presence);
    }
  });

  socket.addEventListener("close", () => {
    people = [];
    setStatus("disconnected");
  });

  let status: Status = "connecting";
  let people: Person[] = [];
  let presence: ClientMessage | undefined;
  const listeners = new Set<() => void>();

  function setStatus(next: Status) {
    status = next;
    tellListeners();
  }

  function tellListeners() {
    for (const listener of listeners) listener();
  }

  return {
    getStatus: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: () => socket.close(),
    getPeople: () => people,
    setPresence: (name, blockId) => {
      presence = { type: "PRESENCE", name, blockId };
      // Before joining, this is kept and sent after SYNC.
      if (status === "connected") send(presence);
    },
  };
}
