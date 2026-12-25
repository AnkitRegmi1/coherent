import type { SuggestionState } from "./useSuggestion.ts";

export type Mark = "target" | "read" | "changed" | "unused";

/** Which blocks the AI will read or change, or has read or wants to change. */
export function threadMarks(state: SuggestionState, blockIds: string[]): Map<string, Mark> {
  const marks = new Map<string, Mark>();
  switch (state.step) {
    case "writing":
    case "accepted":
      return marks;
    case "choosing":
      for (const id of blockIds) marks.set(id, state.sourceIds.includes(id) ? "read" : "unused");
      marks.set(state.targetId, "target");
      return marks;
    case "thinking":
    case "failed":
      for (const id of state.request.sourceBlockIds) marks.set(id, "read");
      marks.set(state.request.targetBlockId, "target");
      return marks;
    case "ready":
    case "blocked":
      for (const note of state.proposal.readSet) marks.set(note.blockId, "read");
      for (const note of state.proposal.writeSet) marks.set(note.blockId, "target");
      if (state.step === "blocked") {
        for (const conflict of state.conflicts) {
          if ("blockId" in conflict) marks.set(conflict.blockId, "changed");
        }
      }
      return marks;
  }
}
