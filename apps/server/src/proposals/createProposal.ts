import {
  fingerprint,
  type BlockFingerprint,
  type BlockSnapshot,
} from "@coherent/core";
import {
  readBlocks,
  type CreateProposalRequest,
  type Proposal,
} from "@coherent/protocol";
import { randomUUID } from "node:crypto";
import type * as Y from "yjs";
import type { AiProvider } from "../ai/provider.ts";

export class UnknownBlockError extends Error {}

/** Generates a proposal without changing the document. */
export async function createProposal(
  documentId: string,
  doc: Y.Doc,
  ai: AiProvider,
  request: CreateProposalRequest,
): Promise<Proposal> {
  const blocks = readBlocks(doc);
  function findBlock(id: string): BlockSnapshot {
    const block = blocks.find((candidate) => candidate.id === id);
    if (!block) throw new UnknownBlockError(`There is no block "${id}"`);
    return block;
  }
  const target = findBlock(request.targetBlockId);
  const sources = [...new Set(request.sourceBlockIds)]
    .filter((id) => id !== target.id)
    .map(findBlock);
  const blocksTheAiReads = [target, ...sources];

  // Fingerprint before calling the AI: the document can change while it runs.
  const readSet: BlockFingerprint[] = [];
  for (const block of blocksTheAiReads) {
    readSet.push(fingerprint(block));
  }
  const writeSet = [fingerprint(target)];

  const { text: newText, reasons } = await ai.rewrite({
    instruction: request.instruction,
    target,
    sources,
  });

  return {
    id: randomUUID(),
    documentId,
    status: "open",
    instruction: request.instruction,
    model: ai.model,
    createdAt: new Date().toISOString(),
    ...(request.replaces !== undefined && { replaces: request.replaces }),
    readSet,
    writeSet,
    // The AI can be wrong about its own answer, so keep only what adds up.
    reasons: reasons.filter(
      ({ phrase, blockId }) =>
        phrase !== "" && newText.includes(phrase) && sources.some(({ id }) => id === blockId),
    ),
    operations: [{ kind: "replaceBlockText", blockId: target.id, newText }],
  };
}
