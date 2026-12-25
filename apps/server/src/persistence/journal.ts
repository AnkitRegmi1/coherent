import type { DocumentInfo } from "@coherent/protocol";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createProposalStore, type ProposalStore } from "./proposals.ts";
import { createShareLinkStore, type ShareLinkStore } from "./shareLinks.ts";

/** Append-only log of Yjs updates for one document. */
export type Journal = {
  append: (edit: Uint8Array, author?: string, proposalId?: string) => void;
  /** Every saved update, oldest first. */
  readAll: () => SavedEdit[];
};

export type SavedEdit = {
  readonly revision: number;
  readonly edit: Uint8Array;
  /** Null for the first content and for edits saved before names were. */
  readonly author: string | null;
  /** The accepted suggestion this edit came from. */
  readonly proposalId: string | null;
  readonly savedAt: string;
};

export type Storage = {
  listDocuments: () => DocumentInfo[];
  hasDocument: (id: string) => boolean;
  createDocument: (document: DocumentInfo) => void;
  renameDocument: (id: string, title: string) => boolean;
  journalFor: (id: string) => Journal;
  readonly proposals: ProposalStore;
  readonly shareLinks: ShareLinkStore;
  /** Saves everything `action` writes, or nothing if it throws. */
  transaction: (action: () => void) => void;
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

  const insertEdit = database.prepare<[string, Uint8Array, string | null, string | null]>(
    "INSERT INTO document_updates (doc_id, update_blob, author, proposal_id) VALUES (?, ?, ?, ?)",
  );
  const selectEdits = database.prepare<[string], SavedEdit>(`
    SELECT revision, update_blob AS edit, author, proposal_id AS proposalId,
           strftime('%Y-%m-%dT%H:%M:%SZ', created_at) AS savedAt
    FROM document_updates WHERE doc_id = ? ORDER BY revision
  `);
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
      append: (edit, author, proposalId) => {
        insertEdit.run(id, edit, author ?? null, proposalId ?? null);
      },
      readAll: () => selectEdits.all(id),
    }),
    proposals: createProposalStore(database),
    shareLinks: createShareLinkStore(database),
    transaction: (action) => database.transaction(action)(),
    close: () => {
      database.close();
    },
  };
}

/** Runs the migrations this database has not had yet. */
function prepareTables(database: Database.Database): void {
  const version = Number(database.pragma("user_version", { simple: true }));
  if (version < 1) addDocuments(database);
  if (version < 2) addProposals(database);
  if (version < 3) addAuthors(database);
  if (version < 4) addShareLinks(database);
}

function addDocuments(database: Database.Database): void {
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

function addProposals(database: Database.Database): void {
  database.transaction(() => {
    database.exec(`
      CREATE TABLE proposals (
        id       TEXT PRIMARY KEY,
        doc_id   TEXT NOT NULL REFERENCES documents (id),
        status   TEXT NOT NULL,
        replaces TEXT REFERENCES proposals (id),
        content  TEXT NOT NULL
      );
      CREATE INDEX proposals_by_document ON proposals (doc_id, status);
      CREATE INDEX proposals_by_replaced ON proposals (replaces);
    `);
    database.pragma("user_version = 2");
  })();
}

function addAuthors(database: Database.Database): void {
  database.transaction(() => {
    database.exec(`
      ALTER TABLE document_updates ADD COLUMN author TEXT;
      ALTER TABLE document_updates ADD COLUMN proposal_id TEXT REFERENCES proposals (id);
    `);
    database.pragma("user_version = 3");
  })();
}

function addShareLinks(database: Database.Database): void {
  database.transaction(() => {
    database.exec(`
      CREATE TABLE share_links (
        token      TEXT PRIMARY KEY,
        doc_id     TEXT NOT NULL REFERENCES documents (id),
        access     TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (doc_id, access)
      );
    `);
    database.pragma("user_version = 4");
  })();
}
