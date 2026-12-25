import {
  fromBase64,
  readBlocks,
  ServerMessage,
  setBlockText,
  toBase64,
  type ClientMessage,
  type HistoryEntry,
  type LinkAccess,
  type ShareLink,
} from "@coherent/protocol";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import { Awareness, encodeAwarenessUpdate } from "y-protocols/awareness";
import * as Y from "yjs";
import { createApp } from "../src/app.ts";

const PASSWORD = "correct horse battery";
const DOCUMENT = "product-launch";

let folder: string;
let server: Server;
let address: string;
let cookie: string;
let open: WebSocket[];

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "coherent-"));
  server = createApp({ dataDir: folder, ownerPassword: PASSWORD }).listen(0, "127.0.0.1");
  await once(server, "listening");
  address = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  open = [];
  const response = await ask("POST", "/session", { body: { password: PASSWORD } });
  cookie = response.headers.get("set-cookie")!.split(";")[0]!;
});

afterEach(async () => {
  for (const socket of open) socket.terminate();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  rmSync(folder, { recursive: true, force: true });
});

function ask(method: string, path: string, { body, headers }: { body?: unknown; headers?: Record<string, string> } = {}) {
  return fetch(`http://${address}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

const asOwner = (method: string, path: string, body?: unknown) => ask(method, path, { body, headers: { cookie } });

async function createLink(access: LinkAccess): Promise<string> {
  const response = await asOwner("PUT", `/documents/${DOCUMENT}/links/${access}`);
  return ((await response.json()) as ShareLink).token;
}

/** One browser window, without the browser. */
async function openWindow(options: { shareToken?: string; documentId?: string; cookie?: string }) {
  const { shareToken, documentId = DOCUMENT } = options;
  const socket = new WebSocket(`ws://${address}`, { headers: options.cookie ? { cookie: options.cookie } : {} });
  open.push(socket);
  const doc = new Y.Doc();
  const errors: string[] = [];
  const send = (message: ClientMessage) => socket.send(JSON.stringify(message));
  socket.on("message", (data) => {
    const message = ServerMessage.parse(JSON.parse(String(data)));
    if (message.type === "SYNC" || message.type === "SERVER_UPDATE") Y.applyUpdate(doc, fromBase64(message.update));
    if (message.type === "ERROR") errors.push(message.code);
  });
  await once(socket, "open");
  send({ type: "HELLO", documentId, stateVector: toBase64(Y.encodeStateVector(doc)), ...(shareToken !== undefined && { shareToken }) });
  await once(socket, "message");

  const awareness = new Awareness(doc);
  return {
    socket,
    errors,
    awareness,
    text: () => readBlocks(doc).map((block) => block.text).join("\n"),
    say: (name: string, whose = awareness) => {
      whose.setLocalStateField("user", { name });
      send({ type: "AWARENESS", update: toBase64(encodeAwarenessUpdate(whose, [whose.clientID])) });
    },
    write: (text: string) => {
      const before = Y.encodeStateVector(doc);
      setBlockText(doc, "requirements", text);
      send({ type: "UPDATE", id: 1, update: toBase64(Y.encodeStateAsUpdate(doc, before)) });
    },
    stop: () => awareness.destroy(),
  };
}

const authors = async () => {
  const response = await asOwner("GET", `/documents/${DOCUMENT}/history`);
  return ((await response.json()) as HistoryEntry[]).map((entry) => entry.person);
};

test("everything except a link needs the password", async () => {
  const paths = [
    ["GET", "/documents"],
    ["POST", "/documents"],
    ["PATCH", `/documents/${DOCUMENT}`],
    ["GET", `/documents/${DOCUMENT}/history`],
    ["GET", `/documents/${DOCUMENT}/links`],
    ["PUT", `/documents/${DOCUMENT}/links/edit`],
    ["DELETE", `/documents/${DOCUMENT}/links/edit`],
    ["GET", `/documents/${DOCUMENT}/proposals/open`],
    ["POST", `/documents/${DOCUMENT}/proposals`],
    ["POST", `/documents/${DOCUMENT}/check`],
    ["POST", "/proposals/any/accept"],
    ["POST", "/proposals/any/reject"],
    ["GET", "/ai"],
    ["PUT", "/ai"],
    ["DELETE", "/ai"],
    ["POST", "/ai/models"],
  ] as const;
  const token = await createLink("edit");
  for (const [method, path] of paths) {
    const response = await ask(method, path, { headers: { Authorization: `Bearer ${token}` } });
    expect([method, path, response.status]).toEqual([method, path, 401]);
  }
  expect((await asOwner("GET", "/documents")).status).toBe(200);
});

test("a link tells a guest about one file", async () => {
  const token = await createLink("view");
  const response = await ask("GET", "/shared", { headers: { Authorization: `Bearer ${token}` } });
  expect(await response.json()).toEqual({ id: DOCUMENT, title: "Product launch", access: "view" });
  expect((await ask("GET", "/shared", { headers: { Authorization: "Bearer wrong" } })).status).toBe(404);
  expect(await createLink("view")).toBe(token);
});

test("live editing needs a link for that file, or the password", async () => {
  const other = (await (await asOwner("POST", "/documents", { title: "Private" })).json()) as { id: string };
  const shareToken = await createLink("edit");
  expect((await openWindow({})).errors).toEqual(["NO_ACCESS"]);
  expect((await openWindow({ shareToken: "wrong", cookie })).errors).toEqual(["NO_ACCESS"]);
  expect((await openWindow({ shareToken, documentId: other.id })).errors).toEqual(["NO_ACCESS"]);
  expect((await openWindow({ shareToken })).errors).toEqual([]);
  expect((await openWindow({ cookie })).errors).toEqual([]);
});

test("a view link sees edits, but the server refuses its own", async () => {
  const owner = await openWindow({ cookie });
  const shareToken = await createLink("view");
  const viewer = await openWindow({ shareToken });
  const reader = await openWindow({ shareToken });
  viewer.write("Launch date: never");
  await expect.poll(() => viewer.errors).toEqual(["VIEW_ONLY"]);
  owner.write("Launch date: March 15");
  await expect.poll(reader.text).toContain("March 15");
  expect((await openWindow({ cookie })).text()).toContain("March 15");
  expect(owner.text()).not.toContain("never");
  owner.stop();
  viewer.stop();
  reader.stop();
});

test("a guest's edit reaches the owner and is marked in the history", async () => {
  const owner = await openWindow({ cookie });
  const guest = await openWindow({ shareToken: await createLink("edit") });
  guest.say("Maya");
  guest.write("Launch date: March 15");
  await expect.poll(owner.text).toContain("March 15");
  expect((await authors())[0]).toBe("Maya (guest)");
  owner.stop();
  guest.stop();
});

test("a guest can't rename the owner", async () => {
  const owner = await openWindow({ cookie });
  const guest = await openWindow({ shareToken: await createLink("edit") });
  owner.say("Ankit");
  await once(guest.socket, "message");
  const pretend = new Awareness(new Y.Doc());
  pretend.clientID = owner.awareness.clientID;
  pretend.setLocalState({});
  for (let index = 0; index < 5; index += 1) guest.say("Someone else", pretend);
  owner.write("Launch date: March 15");
  await expect.poll(guest.text).toContain("March 15");
  expect((await authors())[0]).toBe("Ankit");
  pretend.destroy();
  owner.stop();
  guest.stop();
});

test("turning a link off sends its guests away and keeps the other link", async () => {
  const shareToken = await createLink("edit");
  const viewToken = await createLink("view");
  const owner = await openWindow({ cookie });
  const guest = await openWindow({ shareToken });
  const viewer = await openWindow({ shareToken: viewToken });
  const closed = once(guest.socket, "close");
  await asOwner("DELETE", `/documents/${DOCUMENT}/links/edit`);
  guest.write("Too late");
  await closed;
  expect(guest.errors).toContain("NO_ACCESS");
  expect((await openWindow({ shareToken })).errors).toEqual(["NO_ACCESS"]);
  expect(viewer.socket.readyState).toBe(WebSocket.OPEN);
  expect((await openWindow({ cookie })).text()).not.toContain("Too late");
  expect(await createLink("edit")).not.toBe(shareToken);
  owner.stop();
  guest.stop();
  viewer.stop();
});

test("another website can't use the owner's browser", async () => {
  const response = await ask("GET", "/documents", { headers: { cookie, Origin: "https://evil.example" } });
  expect(response.status).toBe(403);
});
