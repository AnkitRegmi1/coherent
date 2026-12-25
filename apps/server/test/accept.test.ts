import { readBlocks, setBlockText, type Proposal } from "@coherent/protocol";
import express from "express";
import { mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { WebSocket } from "ws";
import { createFakeAi } from "../src/ai/provider.ts";
import { FIRST_DOCUMENT, openStorage, type Storage } from "../src/persistence/journal.ts";
import { proposalRoutes } from "../src/proposals/routes.ts";
import { createRooms, type Room } from "../src/rooms/rooms.ts";

let folder: string;
let storage: Storage;
let room: Room;
let http: Server;
let address: string;
let sent: string[];

async function start() {
  storage = openStorage(join(folder, "test.sqlite"));
  const rooms = createRooms(storage);
  room = rooms.get(FIRST_DOCUMENT.id)!;
  // Stands in for a connected client.
  sent = [];
  room.windows.add({ send: (message: string) => sent.push(message) } as unknown as WebSocket);

  const app = express();
  app.use(express.json());
  app.use(proposalRoutes(rooms, storage, () => createFakeAi(0)));
  await new Promise<void>((ready) => {
    http = app.listen(0, "127.0.0.1", () => ready());
  });
  address = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
}

async function stop() {
  await new Promise((closed) => http.close(closed));
  storage.close();
}

async function restart() {
  await stop();
  await start();
}

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "coherent-"));
  await start();
});

afterEach(async () => {
  await stop();
  rmSync(folder, { recursive: true, force: true });
});

async function post(path: string, body: unknown = { approvedBy: "Ankit" }) {
  const response = await fetch(address + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

async function ask(replaces?: string): Promise<Proposal> {
  const answer = await post(`/documents/${FIRST_DOCUMENT.id}/proposals`, {
    instruction: "Use the launch date",
    targetBlockId: "summary",
    sourceBlockIds: ["requirements"],
    replaces,
  });
  return answer.body as Proposal;
}

const summary = () => readBlocks(room.doc).find((block) => block.id === "summary")?.text;
const savedEdits = () => storage.journalFor(FIRST_DOCUMENT.id).readAll().length;

test("accepting puts the text in the document, on disk and in every window", async () => {
  const proposal = await ask();
  expect(await post(`/proposals/${proposal.id}/accept`)).toEqual({
    status: 200,
    body: { safe: true },
  });

  expect(summary()).toBe("[Fake AI] Launch date: March 1");
  expect(sent).toHaveLength(1);
  const restarted = createRooms(storage).get(FIRST_DOCUMENT.id)!;
  expect(readBlocks(restarted.doc)).toEqual(readBlocks(room.doc));
});

test("accepting twice at the same time changes the document once", async () => {
  const proposal = await ask();
  const before = savedEdits();
  const answers = await Promise.all([
    post(`/proposals/${proposal.id}/accept`),
    post(`/proposals/${proposal.id}/accept`),
  ]);

  expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409]);
  expect(savedEdits()).toBe(before + 1);
});

test("an outdated suggestion changes nothing", async () => {
  const proposal = await ask();
  setBlockText(room.doc, "requirements", "Launch date: March 15");
  const before = savedEdits();

  const answer = await post(`/proposals/${proposal.id}/accept`);
  expect(answer).toMatchObject({
    status: 409,
    body: { conflicts: [{ code: "DEPENDENCY_CHANGED", currentText: "Launch date: March 15" }] },
  });
  expect(summary()).toBe("The product launch is planned for spring.");
  expect(savedEdits()).toBe(before);
  expect(sent).toHaveLength(0);
});

test("if saving fails, nobody sees the change and it can be tried again", async () => {
  const proposal = await ask();
  const { append } = room.journal;
  room.journal.append = () => {
    throw new Error("The disk is full");
  };
  const failed = await fetch(`${address}/proposals/${proposal.id}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ approvedBy: "Ankit" }),
  });
  expect(failed.status).toBe(500);
  expect(summary()).toBe("The product launch is planned for spring.");
  expect(sent).toHaveLength(0);

  room.journal.append = append;
  expect((await post(`/proposals/${proposal.id}/accept`)).status).toBe(200);
});

test("saves the edit and the status together, or not at all", async () => {
  const proposal = await ask();
  const before = savedEdits();
  expect(() =>
    storage.transaction(() => {
      room.journal.append(new Uint8Array([0, 0]));
      storage.proposals.setStatus(proposal.id, "merged");
      throw new Error("The power went out");
    }),
  ).toThrow();

  expect(savedEdits()).toBe(before);
  expect(storage.proposals.get(proposal.id)?.status).toBe("open");
});

const getOpen = async () =>
  (await fetch(`${address}/documents/${FIRST_DOCUMENT.id}/proposals/open`)).json();

test("an open suggestion can still be answered after a restart", async () => {
  const proposal = await ask();
  await restart();
  expect(await getOpen()).toEqual(proposal);
  expect((await post(`/proposals/${proposal.id}/accept`)).status).toBe(200);

  await restart();
  expect(await getOpen()).toBeNull();
  expect((await post(`/proposals/${proposal.id}/accept`)).status).toBe(409);
});

test("another try replaces the earlier suggestion without changing it", async () => {
  const first = await ask();
  const second = await ask(first.id);
  expect(await getOpen()).toEqual(second);
  expect(storage.proposals.get(first.id)).toEqual(first);

  await post(`/proposals/${second.id}/reject`);
  expect(await getOpen()).toBeNull();
});
