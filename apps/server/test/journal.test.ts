import { readBlocks } from "@coherent/protocol";
import Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import * as Y from "yjs";
import { FIRST_DOCUMENT, openStorage, type SavedEdit } from "../src/persistence/journal.ts";
import { createRooms } from "../src/rooms/rooms.ts";

let folder: string;
let file: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "coherent-"));
  file = join(folder, "data", "test.sqlite");
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

function saveText(append: (edit: Uint8Array) => void, text: string) {
  const doc = new Y.Doc();
  doc.on("update", (edit: Uint8Array) => append(edit));
  for (const [index, letter] of [...text].entries()) {
    doc.getText("text").insert(index, letter);
  }
}

function rebuildText(edits: SavedEdit[]) {
  const doc = new Y.Doc();
  for (const { edit } of edits) Y.applyUpdate(doc, edit);
  return doc.getText("text").toString();
}

test("starts with one file and an empty journal", () => {
  const storage = openStorage(file);
  expect(storage.listDocuments()).toEqual([FIRST_DOCUMENT]);
  expect(storage.journalFor(FIRST_DOCUMENT.id).readAll()).toEqual([]);
  storage.close();
});

test("keeps each file's edits apart, even after a restart", () => {
  const before = openStorage(file);
  before.createDocument({ id: "a", title: "A" });
  before.createDocument({ id: "b", title: "B" });
  saveText(before.journalFor("a").append, "first");
  saveText(before.journalFor("b").append, "second");
  before.renameDocument("b", "Renamed");
  before.close();

  const after = openStorage(file);
  expect(rebuildText(after.journalFor("a").readAll())).toBe("first");
  expect(rebuildText(after.journalFor("b").readAll())).toBe("second");
  expect(after.listDocuments().at(-1)).toEqual({ id: "b", title: "Renamed" });
  after.close();
});

test("upgrades a file saved before there were several documents", () => {
  openStorage(file).close(); // creates the folder
  rmSync(file);
  const old = new Database(file);
  old.exec(`CREATE TABLE document_updates (
    revision INTEGER PRIMARY KEY AUTOINCREMENT,
    update_blob BLOB NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  const insert = old.prepare("INSERT INTO document_updates (update_blob) VALUES (?)");
  saveText((edit) => insert.run(edit), "saved earlier");
  old.close();

  const storage = openStorage(file);
  expect(rebuildText(storage.journalFor(FIRST_DOCUMENT.id).readAll())).toBe("saved earlier");
  storage.close();
});

test("a new file starts with one empty paragraph", () => {
  const storage = openStorage(file);
  storage.createDocument({ id: "new", title: "New" });
  const rooms = createRooms(storage);
  expect(readBlocks(rooms.get("new")!.doc)).toMatchObject([{ text: "" }]);
  expect(rooms.get("missing")).toBeUndefined();
  storage.close();
});

test("moves a document from the first format into the page once", () => {
  const storage = openStorage(file);
  storage.createDocument({ id: "old", title: "Old" });
  const doc = new Y.Doc();
  const block = new Y.Map<unknown>([["kind", "heading"], ["text", new Y.Text("Saved words")]]);
  doc.getMap("blocks").set("a", block);
  doc.getArray("blockOrder").push(["a"]);
  storage.journalFor("old").append(Y.encodeStateAsUpdate(doc));

  const upgraded = readBlocks(createRooms(storage).get("old")!.doc);
  expect(upgraded).toEqual([{ id: "a", kind: "heading", text: "Saved words" }]);
  expect(readBlocks(createRooms(storage).get("old")!.doc)).toEqual(upgraded);
  expect(storage.journalFor("old").readAll()).toHaveLength(2);
  storage.close();
});
