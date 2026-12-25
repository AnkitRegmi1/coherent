import type { LinkAccess, SharedDocument, ShareLink } from "@coherent/protocol";
import type { Database } from "better-sqlite3";
import { randomBytes } from "node:crypto";

export type ShareLinkStore = {
  list: (documentId: string) => ShareLink[];
  /** The file a link opens, if the link is on. */
  find: (token: string) => SharedDocument | undefined;
  /** Returns the link that is already on, or makes a new one. */
  turnOn: (documentId: string, access: LinkAccess) => ShareLink;
  /** Returns the link it turned off. */
  turnOff: (documentId: string, access: LinkAccess) => ShareLink | undefined;
};

export function createShareLinkStore(database: Database): ShareLinkStore {
  const selectAll = database.prepare<[string], ShareLink>(
    "SELECT token, access FROM share_links WHERE doc_id = ?",
  );
  const select = database.prepare<[string], SharedDocument>(`
    SELECT documents.id, documents.title, share_links.access
    FROM share_links JOIN documents ON documents.id = share_links.doc_id
    WHERE share_links.token = ?
  `);
  const insert = database.prepare<[string, string, string]>(
    "INSERT INTO share_links (token, doc_id, access) VALUES (?, ?, ?)",
  );
  const remove = database.prepare<[string]>("DELETE FROM share_links WHERE token = ?");

  const list = (documentId: string) => selectAll.all(documentId);
  const current = (documentId: string, access: LinkAccess) =>
    list(documentId).find((link) => link.access === access);

  return {
    list,
    find: (token) => select.get(token),
    turnOn: (documentId, access) => {
      const existing = current(documentId, access);
      if (existing) return existing;
      // Too long to guess: 24 random bytes.
      const link = { token: randomBytes(24).toString("base64url"), access };
      insert.run(link.token, documentId, access);
      return link;
    },
    turnOff: (documentId, access) => {
      const link = current(documentId, access);
      if (link) remove.run(link.token);
      return link;
    },
  };
}
