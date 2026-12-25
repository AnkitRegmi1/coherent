import type { Proposal } from "@coherent/protocol";
import type { Database } from "better-sqlite3";

export type ProposalStore = {
  save: (proposal: Proposal) => void;
  get: (id: string) => Proposal | undefined;
  /** The newest open proposal that was not replaced by another one. */
  latestOpen: (documentId: string) => Proposal | undefined;
  setStatus: (id: string, status: Proposal["status"]) => void;
};

type Row = { status: Proposal["status"]; content: string };

export function createProposalStore(database: Database): ProposalStore {
  const insert = database.prepare<[string, string, string, string | null, string]>(
    "INSERT INTO proposals (id, doc_id, status, replaces, content) VALUES (?, ?, ?, ?, ?)",
  );
  const select = database.prepare<[string], Row>(
    "SELECT status, content FROM proposals WHERE id = ?",
  );
  const selectLatestOpen = database.prepare<[string], Row>(`
    SELECT status, content FROM proposals AS proposal
    WHERE doc_id = ? AND status = 'open'
      AND NOT EXISTS (SELECT 1 FROM proposals WHERE replaces = proposal.id)
    ORDER BY rowid DESC LIMIT 1
  `);
  const updateStatus = database.prepare<[string, string]>(
    "UPDATE proposals SET status = ? WHERE id = ?",
  );

  // The status changes over time, so its column wins over the saved content.
  const read = (row: Row | undefined): Proposal | undefined =>
    row && { ...(JSON.parse(row.content) as Proposal), status: row.status };

  return {
    save: (proposal) => {
      const { id, documentId, status, replaces } = proposal;
      insert.run(id, documentId, status, replaces ?? null, JSON.stringify(proposal));
    },
    get: (id) => read(select.get(id)),
    latestOpen: (documentId) => read(selectLatestOpen.get(documentId)),
    setStatus: (id, status) => {
      updateStatus.run(status, id);
    },
  };
}
