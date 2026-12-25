import {
  readBlocks,
  type BlockChange,
  type HistoryEntry,
  type Proposal,
} from "@coherent/protocol";
import type { BlockSnapshot } from "@coherent/core";
import * as Y from "yjs";
import type { SavedEdit } from "../persistence/journal.ts";

/** Edits by the same person with shorter pauses than this count as one. */
const LONGEST_PAUSE = 5 * 60 * 1000;

function findChanges(before: BlockSnapshot[], after: BlockSnapshot[]): BlockChange[] {
  const old = new Map(before.map((block) => [block.id, block]));
  const now = new Set(after.map((block) => block.id));
  const state = ({ kind, text }: BlockSnapshot) => ({ kind, text });
  return [
    ...after.flatMap((block): BlockChange[] => {
      const previous = old.get(block.id);
      if (!previous) {
        return block.text === "" ? [] : [{ blockId: block.id, after: state(block) }];
      }
      if (previous.text === block.text && previous.kind === block.kind) return [];
      return [{ blockId: block.id, before: state(previous), after: state(block) }];
    }),
    ...before
      .filter((block) => !now.has(block.id) && block.text !== "")
      .map((block) => ({ blockId: block.id, before: state(block) })),
  ];
}

function belongTogether(previous: SavedEdit, next: SavedEdit): boolean {
  return (
    previous.proposalId === null &&
    next.proposalId === null &&
    previous.author === next.author &&
    Date.parse(next.savedAt) - Date.parse(previous.savedAt) < LONGEST_PAUSE
  );
}

/** Replays a document's saved edits into a readable list, newest first. */
export function buildHistory(
  edits: readonly SavedEdit[],
  findProposal: (id: string) => Proposal | undefined,
): HistoryEntry[] {
  const doc = new Y.Doc();
  const entries: HistoryEntry[] = [];
  let before: BlockSnapshot[] = [];

  edits.forEach((edit, index) => {
    Y.applyUpdate(doc, edit.edit);
    const next = edits[index + 1];
    if (next && belongTogether(edit, next)) return;

    const after = readBlocks(doc);
    const changes = findChanges(before, after);
    before = after;
    if (changes.length === 0) return;
    const proposal = edit.proposalId === null ? undefined : findProposal(edit.proposalId);
    entries.push({
      id: edit.revision,
      at: edit.savedAt,
      person: edit.author,
      changes,
      ...(proposal && {
        ai: {
          model: proposal.model,
          instruction: proposal.instruction,
          facts: proposal.readSet
            .filter((note) => note.blockId !== proposal.writeSet[0]?.blockId)
            .map((note) => note.textAtRead),
        },
      }),
    });
  });
  return entries.reverse();
}
