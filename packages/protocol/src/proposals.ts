import type { ProposalForValidation } from "@coherent/core/model";
import { z } from "zod";

export type { MergeConflict, MergeDecision } from "@coherent/core/model";

export const CreateProposalRequest = z.object({
  instruction: z.string().trim().min(1).max(1000),
  targetBlockId: z.string(),
  sourceBlockIds: z.array(z.string()).max(50),
  /** The earlier suggestion this one is another try at. */
  replaces: z.string().optional(),
});
export type CreateProposalRequest = z.infer<typeof CreateProposalRequest>;

/** Sent with "Accept". */
export const AcceptRequest = z.object({
  approvedBy: z.string().trim().min(1).max(40),
});

/** Words in a suggestion, and the block they came from. */
export type Reason = { readonly phrase: string; readonly blockId: string };

/** An AI suggestion. It is not part of the document until accepted. */
export type Proposal = ProposalForValidation & {
  readonly id: string;
  readonly instruction: string;
  readonly model: string;
  readonly createdAt: string;
  readonly replaces?: string;
  readonly reasons?: readonly Reason[];
};
