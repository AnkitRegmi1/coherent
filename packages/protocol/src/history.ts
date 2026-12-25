import type { BlockKind } from "@coherent/core/model";

export type BlockState = { readonly kind: BlockKind; readonly text: string };

/** What happened to one block. No `before` means added, no `after` deleted. */
export type BlockChange = {
  readonly blockId: string;
  readonly before?: BlockState;
  readonly after?: BlockState;
};

/** Edits one person made close together, or one accepted suggestion. */
export type HistoryEntry = {
  readonly id: number;
  readonly at: string;
  /** Who wrote it, or who approved it if the AI wrote it. */
  readonly person: string | null;
  readonly changes: readonly BlockChange[];
  readonly ai?: {
    readonly model: string;
    readonly instruction: string;
    /** The text the AI read. */
    readonly facts: readonly string[];
  };
};
