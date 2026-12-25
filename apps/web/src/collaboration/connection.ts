import {
  fromBase64,
  ServerMessage,
  toBase64,
  type ClientMessage,
} from "@coherent/protocol";
import { IndexeddbPersistence } from "y-indexeddb";
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import * as Y from "yjs";

const SERVER_URL = `${location.origin.replace("http", "ws")}/sync`;
const LONGEST_WAIT = 10_000;

export type Status = "connecting" | "offline" | "saving" | "saved" | "no-access";

/** Someone who came in with a share link. */
export type Guest = { shareToken: string; canEdit: boolean };

export type Connection = {
  getStatus: () => Status;
  subscribe: (listener: () => void) => () => void;
  close: () => void;
  /** Everyone's name and cursor. */
  readonly awareness: Awareness;
};

/**
 * Syncs a local Yjs document with the server. A copy is kept in this browser,
 * so writing continues offline and survives a refresh.
 */
export function connect(doc: Y.Doc, documentId: string, guest?: Guest): Connection {
  const canEdit = guest?.canEdit ?? true;
  const awareness = new Awareness(doc);
  // Guests get a copy of their own, so it never mixes with the owner's. Someone
  // who can only read has nothing to lose, so they get none.
  const localCopy = canEdit
    ? new IndexeddbPersistence(`coherent-${guest ? "shared-" : ""}${documentId}`, doc)
    : undefined;
  const listeners = new Set<() => void>();
  let status: Status = "connecting";
  let socket: WebSocket | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let wait = 500;
  let closed = false;
  let joined = false;
  // Edits are numbered per connection. The server repeats the number once saved.
  let lastSent = 0;
  let lastSaved = 0;

  function updateStatus(next: Status) {
    if (next === status) return;
    status = next;
    for (const listener of listeners) listener();
  }

  function send(message: ClientMessage) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  function sendEdit(edit: Uint8Array) {
    lastSent += 1;
    send({ type: "UPDATE", id: lastSent, update: toBase64(edit) });
    updateStatus("saving");
  }

  function sendAwareness(ids: number[]) {
    send({ type: "AWARENESS", update: toBase64(encodeAwarenessUpdate(awareness, ids)) });
  }

  function receive(message: ServerMessage) {
    switch (message.type) {
      case "SYNC": {
        Y.applyUpdate(doc, fromBase64(message.update), "server");
        joined = true;
        wait = 500;
        sendAwareness([doc.clientID]); // First, so edits are saved under our name.
        const onServer = Y.decodeSnapshot(fromBase64(message.snapshot));
        if (!canEdit || Y.equalSnapshots(Y.snapshot(doc), onServer)) updateStatus("saved");
        else sendEdit(Y.encodeStateAsUpdate(doc, Y.encodeStateVector(onServer.sv)));
        return;
      }
      case "SERVER_UPDATE":
        Y.applyUpdate(doc, fromBase64(message.update), "server");
        return;
      case "SAVED":
        lastSaved = message.id;
        if (lastSaved === lastSent) updateStatus("saved");
        return;
      case "AWARENESS":
        applyAwarenessUpdate(awareness, fromBase64(message.update), "server");
        return;
      case "ERROR":
        if (message.code === "NO_ACCESS") {
          closed = true; // Trying again would not help.
          updateStatus("no-access");
          socket?.close();
        }
        console.error("The server reported an error:", message.code);
    }
  }

  function open() {
    clearTimeout(retry);
    if (closed) return;
    const current = new WebSocket(SERVER_URL);
    socket = current;
    lastSent = 0;
    lastSaved = 0;
    current.addEventListener("open", () =>
      send({
        type: "HELLO",
        documentId,
        stateVector: toBase64(Y.encodeStateVector(doc)),
        ...(guest && { shareToken: guest.shareToken }),
      }),
    );
    current.addEventListener("message", (event) =>
      receive(ServerMessage.parse(JSON.parse(String(event.data)))),
    );
    current.addEventListener("close", () => {
      if (closed) return;
      joined = false;
      const others = [...awareness.getStates().keys()].filter((id) => id !== doc.clientID);
      removeAwarenessStates(awareness, others, "server");
      updateStatus("offline");
      retry = setTimeout(open, wait);
      wait = Math.min(wait * 2, LONGEST_WAIT);
    });
  }

  function retryNow() {
    if (socket?.readyState === WebSocket.CLOSED) open();
  }

  doc.on("update", (edit: Uint8Array, origin: unknown) => {
    // Edits made before joining are sent together after SYNC.
    if (joined && canEdit && origin !== "server") sendEdit(edit);
  });

  awareness.on("update", ({ added, updated, removed }: Record<string, number[]>, origin: unknown) => {
    if (joined && origin !== "server") sendAwareness([...added!, ...updated!, ...removed!]);
  });

  window.addEventListener("online", retryNow);
  // Load the local copy first, so that its edits are part of the first sync.
  Promise.resolve(localCopy?.whenSynced)
    .catch((error: unknown) => console.error("This browser cannot keep a local copy:", error))
    .then(open, console.error);

  return {
    getStatus: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: () => {
      closed = true;
      clearTimeout(retry);
      window.removeEventListener("online", retryNow);
      awareness.destroy();
      socket?.close();
      void localCopy?.destroy();
    },
    awareness,
  };
}
