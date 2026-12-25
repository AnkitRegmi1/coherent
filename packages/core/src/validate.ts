import {fingerprint } from "./fingerprint.ts"
import type {
  DocumentSnapshot,
  MergeDecision,
  ProposalForValidation,
  MergeConflict
} from "./model.ts";

/**
 * Decides whether a proposal can merge into the current document. It must be
 * pure: no I/O, no clock, no mutation of its inputs.
 */
export function validate(
  proposal: ProposalForValidation,
  current: DocumentSnapshot,
): MergeDecision {
  if(proposal.documentId !== current.documentId){
    return { safe: false, conflicts: [{ code: "WRONG_DOCUMENT"}]}
  }

  if (proposal.status !== "open"){
    return { safe: false, conflicts: [{ code: "NOT_OPEN", status: proposal.status }]};
    
  }
  // A suggestion may only change the blocks it was made for.
  const targets = new Set(proposal.writeSet.map((note) => note.blockId));
  const staysOnTarget = proposal.operations.every((operation) => targets.has(operation.blockId));
  if (proposal.operations.length === 0 || !staysOnTarget) {
    return {
      safe: false,
      conflicts: [{
        code: "INVALID_OPERATION",
        message: "This suggestion tries to change something it was not made for.",
      }],
    };
  }

  const conflicts : MergeConflict[] = [];
  for(const note of proposal.readSet) {
    const isTarget = proposal.writeSet.some((target)=> target.blockId === note.blockId )
    if (isTarget) continue;

    const currentBlock = current.blocks.find((block) => block.id === note.blockId)
    if(!currentBlock) {
      conflicts.push({
        code: "DEPENDENCY_DELETED",
        blockId: note.blockId,
        previousText: note.textAtRead
      });

      continue;
    }

    const changed = fingerprint(currentBlock).hash !== note.hash ;
    if (changed){
      conflicts.push({
        code: "DEPENDENCY_CHANGED",
        blockId: note.blockId,
        previousText: note.textAtRead,
        currentText:currentBlock.text
      });
    }
  }
  for (const note of proposal.writeSet){
    const currentBlock = current.blocks.find((block) => block.id === note.blockId)
    if(!currentBlock){
      conflicts.push ({
        code: "TARGET_DELETED",
        blockId: note.blockId,
        previousText: note.textAtRead
      });

      continue;
    }
    const changed = fingerprint(currentBlock).hash !== note.hash;
    if(changed) {
      conflicts.push ({
        code: "TARGET_CHANGED",
        blockId: note.blockId,
        previousText: note.textAtRead,
        currentText: currentBlock.text,
      });
    }
  }

  if(conflicts.length > 0){
    return {safe:false, conflicts}

  }
  return {safe: true};
}
