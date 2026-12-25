import {
  validate,
  type DocumentSnapshot,
  type MergeDecision,
} from "@coherent/core";
import { readBlocks, type Proposal } from "@coherent/protocol";
import type * as Y from "yjs";

/** Validates a proposal against the live document. */
export function checkProposal(
  proposal: Proposal,
  documentId: string,
  doc: Y.Doc,
): MergeDecision {
  const current: DocumentSnapshot = { documentId, blocks: readBlocks(doc) };

  return validate(proposal, current);
}
