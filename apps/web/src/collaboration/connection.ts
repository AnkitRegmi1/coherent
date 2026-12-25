import {
  fromBase64,
  ServerMessage,
  toBase64,
  type ClientMessage,
} from "@coherent/protocol";
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import * as Y from "yjs";

const SERVER_URL = `${location.origin.replace("http", "ws")}/sync`;

export type Status = "connecting" | "connected" | "disconnected";

export type Connection = {
  getStatus: () => Status;
  subscribe: (listener: () => void) => () => void;
  close: () => void;
  /** Everyone's name and cursor. */
  readonly awareness: Awareness;
};

/** Syncs a local Yjs document with the server. */
export function connect(doc: Y.Doc, documentId: string): Connection {
  const socket = new WebSocket(SERVER_URL);
  const awareness = new Awareness(doc);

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

  function sendAwareness(ids: number[]) {
    send({ type: "AWARENESS", update: toBase64(encodeAwarenessUpdate(awareness, ids)) });
  }

  awareness.on("update", ({ added, updated, removed }: Record<string, number[]>, origin: unknown) => {
    if (origin === "server" || status !== "connected") return;
    sendAwareness([...added!, ...updated!, ...removed!]);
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
    if (message.type === "AWARENESS") {
      applyAwarenessUpdate(awareness, fromBase64(message.update), "server");
      return;
    }
    Y.applyUpdate(doc, fromBase64(message.update), "server");
    if (message.type === "SYNC") {
      setStatus("connected");
      sendAwareness([doc.clientID]);
    }
  });

  socket.addEventListener("close", () => {
    const others = [...awareness.getStates().keys()].filter((id) => id !== doc.clientID);
    removeAwarenessStates(awareness, others, "server");
    setStatus("disconnected");
  });

  let status: Status = "connecting";
  const listeners = new Set<() => void>();

  function setStatus(next: Status) {
    status = next;
    for (const listener of listeners) listener();
  }

  return {
    getStatus: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: () => {
      awareness.destroy();
      socket.close();
    },
    awareness,
  };
}
