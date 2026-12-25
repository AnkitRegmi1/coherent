import { changeText, getBlocks, type Proposal } from "@coherent/protocol";
import * as Y from "yjs";

/**
 * Builds the update that applies a proposal. It works on a clone, so the live
 * document is untouched until the update has been persisted.
 */
export function createMergeEdit(proposal: Proposal, doc: Y.Doc): Uint8Array {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));

  // Stays empty if the document already has the proposed text.
  let edit = Y.encodeStateAsUpdate(new Y.Doc());
  copy.on("update", (update: Uint8Array) => {
    edit = update;
  });
  copy.transact(() => {
    for (const { blockId, newText } of proposal.operations) {
      const text = getBlocks(copy).get(blockId)?.get("text");
      if (!(text instanceof Y.Text)) throw new Error(`There is no block "${blockId}"`);
      changeText(text, newText);
    }
  });
  return edit;
}
