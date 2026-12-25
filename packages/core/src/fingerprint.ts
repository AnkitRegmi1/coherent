import { createHash } from "node:crypto"
import type { BlockFingerprint, BlockSnapshot } from "./model.ts";

/**
 * Equal {id, kind, text} must always give an equal hash, and a change to any
 * of the three must change it. Property order must not matter.
 */
export function fingerprint(block: BlockSnapshot): BlockFingerprint {
  const content = JSON.stringify([block.id,block.kind, block.text])
  const hash = createHash("sha256").update(content).digest("hex");
  return {
    blockId: block.id,
    textAtRead: block.text,
    hash: hash,
  }
}
