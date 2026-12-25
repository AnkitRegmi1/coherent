import type { DocumentInfo } from "@coherent/protocol";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

/** Append-only log of Yjs updates for one document. */
export type Journal = {
  append: (edit: Uint8Array) => void;
  /** Every saved update, oldest first. */
  readAll: () => Uint8Array[];
};

export type Storage = {
  listDocuments: () => DocumentInfo[];
  hasDocument: (id: string) => boolean;
  createDocument: (document: DocumentInfo) => void;
  renameDocument: (id: string, title: string) => boolean;
  journalFor: (id: string) => Journal;
  close: () => void;
};

export const FIRST_DOCUMENT: DocumentInfo = {
  id: "product-launch",
  title: "Product launch",
};

export function openStorage(file: string): Storage {
  mkdirSync(dirname(file), { recursive: true });
  const database = new Database(file);
  database.pragma("journal_mode = WAL");
  // An acknowledged update must survive a power loss.
  database.pragma("synchronous = FULL");
  prepareTables(database);

  const insertEdit = database.prepare<[string, Uint8Array]>(
    "INSERT INTO document_updates (doc_id, update_blob) VALUES (?, ?)",
  );
  const selectEdits = database.prepare<[string], { update_blob: Uint8Array }>(
    "SELECT update_blob FROM document_updates WHERE doc_id = ? ORDER BY revision",
  );
  const selectDocuments = database.prepare<[], DocumentInfo>(
    "SELECT id, title FROM documents ORDER BY created_at, rowid",
  );
  const selectDocument = database.prepare<[string]>(
    "SELECT 1 FROM documents WHERE id = ?",
  );
  const insertDocument = database.prepare<[string, string]>(
    "INSERT INTO documents (id, title) VALUES (?, ?)",
  );
  const updateTitle = database.prepare<[string, string]>(
    "UPDATE documents SET title = ? WHERE id = ?",
  );

  return {
    listDocuments: () => selectDocuments.all(),
    hasDocument: (id) => selectDocument.get(id) !== undefined,
    createDocument: ({ id, title }) => {
      insertDocument.run(id, title);
    },
    renameDocument: (id, title) => updateTitle.run(title, id).changes > 0,
    journalFor: (id) => ({
      append: (edit) => {
        insertEdit.run(id, edit);
      },
      readAll: () => selectEdits.all(id).map((row) => row.update_blob),
    }),
    close: () => {
      database.close();
    },
  };
}

/** Creates the schema, or migrates a single-document database. */
function prepareTables(database: Database.Database): void {
  if (database.pragma("user_version", { simple: true }) !== 0) return;
  database.transaction(() => {
    database.exec(`
      CREATE TABLE IF NOT EXISTS document_updates (
        revision    INTEGER PRIMARY KEY AUTOINCREMENT,
        update_blob BLOB NOT NULL,
        created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      -- Edits saved earlier all belong to the first document.
      ALTER TABLE document_updates
        ADD COLUMN doc_id TEXT NOT NULL DEFAULT '${FIRST_DOCUMENT.id}';
      CREATE INDEX document_updates_by_document
        ON document_updates (doc_id, revision);
      CREATE TABLE documents (
        id         TEXT PRIMARY KEY,
        title      TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    database
      .prepare("INSERT INTO documents (id, title) VALUES (?, ?)")
      .run(FIRST_DOCUMENT.id, FIRST_DOCUMENT.title);
    database.pragma("user_version = 1");
  })();
}
