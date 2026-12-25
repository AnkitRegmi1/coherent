import { fingerprint } from "./fingerprint.ts";
import type {
  BlockFingerprint,
  BlockSnapshot,
  DocumentSnapshot,
  MergeConflict,
  MergeDecision,
  ProposalForValidation,
} from "./model.ts";

/**
 * Decides whether a proposal can merge into the current document. It must be
 * pure: no I/O, no clock, no mutation of its inputs.
 */
export function validate(
  proposal: ProposalForValidation,
  current: DocumentSnapshot,
): MergeDecision {
  if (proposal.documentId !== current.documentId) {
    return { safe: false, conflicts: [{ code: "WRONG_DOCUMENT" }] };
  }
  if (proposal.status !== "open") {
    return { safe: false, conflicts: [{ code: "NOT_OPEN", status: proposal.status }] };
  }

  // A suggestion may only change the blocks it was made for.
  const targets = new Set(proposal.writeSet.map((note) => note.blockId));
  const staysOnTarget = proposal.operations.every((operation) => targets.has(operation.blockId));
  if (proposal.operations.length === 0 || !staysOnTarget) {
    const message = "This suggestion tries to change something it was not made for.";
    return { safe: false, conflicts: [{ code: "INVALID_OPERATION", message }] };
  }

  const blocks = new Map(current.blocks.map((block) => [block.id, block]));
  const conflicts = [
    // A block that is both read and changed is reported once, as the target.
    ...proposal.readSet
      .filter((note) => !targets.has(note.blockId))
      .flatMap((note) => findConflict(note, blocks, "DEPENDENCY")),
    ...proposal.writeSet.flatMap((note) => findConflict(note, blocks, "TARGET")),
  ];
  return conflicts.length > 0 ? { safe: false, conflicts } : { safe: true };
}

function findConflict(
  note: BlockFingerprint,
  blocks: ReadonlyMap<string, BlockSnapshot>,
  role: "DEPENDENCY" | "TARGET",
): MergeConflict[] {
  const { blockId, textAtRead: previousText } = note;
  const block = blocks.get(blockId);
  if (!block) return [{ code: `${role}_DELETED`, blockId, previousText }];
  if (fingerprint(block).hash === note.hash) return [];
  return [{ code: `${role}_CHANGED`, blockId, previousText, currentText: block.text }];
}
