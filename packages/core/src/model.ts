export type BlockKind = "heading" | "paragraph";

export type BlockSnapshot = {
  readonly id: string;
  readonly kind: BlockKind;
  readonly text: string;
};

export type DocumentSnapshot = {
  readonly documentId: string;
  readonly blocks: readonly BlockSnapshot[];
};

export type BlockFingerprint = {
  readonly blockId: string;
  readonly hash: string;
  /** Used to explain a conflict to a person. The hash decides equality. */
  readonly textAtRead: string;
};

export type ReplaceBlockText = {
  readonly kind: "replaceBlockText";
  readonly blockId: string;
  readonly newText: string;
};

/** "Stale" is computed by validate(), so it is not a stored status. */
export type ProposalStatus =
  | "generating"
  | "open"
  | "merged"
  | "rejected"
  | "failed";

/** The part of a proposal that validation needs. */
export type ProposalForValidation = {
  readonly documentId: string;
  readonly status: ProposalStatus;
  readonly readSet: readonly BlockFingerprint[];
  readonly writeSet: readonly BlockFingerprint[];
  readonly operations: readonly ReplaceBlockText[];
};

export type MergeConflict =
  | { readonly code: "WRONG_DOCUMENT" }
  | { readonly code: "NOT_OPEN"; readonly status: ProposalStatus }
  | { readonly code: "INVALID_OPERATION"; readonly message: string }
  | {
      readonly code: "DEPENDENCY_CHANGED" | "TARGET_CHANGED";
      readonly blockId: string;
      readonly previousText: string;
      readonly currentText: string;
    }
  | {
      readonly code: "DEPENDENCY_DELETED" | "TARGET_DELETED";
      readonly blockId: string;
      readonly previousText: string;
    };

export type MergeDecision =
  | { readonly safe: true }
  | {
      readonly safe: false;
      readonly conflicts: readonly MergeConflict[];
    };
