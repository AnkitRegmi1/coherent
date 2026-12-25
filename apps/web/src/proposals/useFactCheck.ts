import type { BlockSnapshot } from "@coherent/core/model";
import type { FactProblem } from "@coherent/protocol";
import { useState } from "react";
import { describeAiError } from "../ai/describeAiError.ts";

export type FactCheckState =
  | { step: "idle" }
  | { step: "checking" }
  | { step: "failed"; problem: string }
  | { step: "done"; problems: FactProblem[] };

/** Leaves out problems whose text was edited after the check. */
function withoutOutdated(state: FactCheckState, blocks: BlockSnapshot[]): FactCheckState {
  if (state.step !== "done") return state;
  const current = new Map(blocks.map((block) => [block.id, block.text]));
  return {
    step: "done",
    problems: state.problems.filter((problem) =>
      problem.blocks.every(({ blockId, text }) => current.get(blockId) === text),
    ),
  };
}

export function useFactCheck(documentId: string, blocks: BlockSnapshot[]) {
  const [state, setState] = useState<FactCheckState>({ step: "idle" });

  async function check() {
    setState({ step: "checking" });
    try {
      const response = await fetch(`/api/documents/${documentId}/check`, { method: "POST" });
      const answer = (await response.json()) as unknown;
      if (!response.ok) throw new Error(describeAiError((answer as { error?: unknown }).error));
      setState({ step: "done", problems: answer as FactProblem[] });
    } catch (error) {
      console.error(error);
      setState({
        step: "failed",
        problem: error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  }

  return { state: withoutOutdated(state, blocks), check };
}

export type FactCheck = ReturnType<typeof useFactCheck>;
