import type {
  CreateProposalRequest,
  MergeConflict,
  MergeDecision,
  Proposal,
} from "@coherent/protocol";
import { describeAiError } from "../ai/describeAiError.ts";
import { useCallback, useEffect, useState } from "react";

/** Throws on failure, except for the `expected` status code. */
async function post(path: string, body?: unknown, expected?: number): Promise<unknown> {
  const response = await fetch(path, {
    method: "POST",
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const answer = (await response.json()) as unknown;
  if (!response.ok && response.status !== expected) {
    throw new Error(describeAiError((answer as { error?: unknown }).error));
  }
  return answer;
}

export type SuggestionState =
  | { step: "writing" }
  | { step: "choosing"; targetId: string; sourceIds: string[]; replaces?: string }
  | { step: "thinking"; request: CreateProposalRequest }
  | { step: "failed"; request: CreateProposalRequest; problem: string }
  | {
      step: "ready";
      proposal: Proposal;
      problem?: string;
    }
  | {
      step: "blocked";
      proposal: Proposal;
      conflicts: readonly MergeConflict[];
    }
  | { step: "accepted" };

/** The request that leads to another try at the same suggestion. */
function requestAgain(proposal: Proposal): CreateProposalRequest {
  const targetBlockId = proposal.writeSet[0]!.blockId;
  return {
    instruction: proposal.instruction,
    targetBlockId,
    sourceBlockIds: proposal.readSet
      .map((note) => note.blockId)
      .filter((id) => id !== targetBlockId),
    replaces: proposal.id,
  };
}

export function useSuggestion(documentId: string, online: boolean, myName: string) {
  const [state, setState] = useState<SuggestionState>({ step: "writing" });

  // Pick up a suggestion that was still waiting for an answer.
  useEffect(() => {
    if (!online) return;
    let left = false;
    async function load() {
      const response = await fetch(`/api/documents/${documentId}/proposals/open`);
      if (!response.ok) throw new Error(`The server answered ${response.status}`);
      const proposal = (await response.json()) as Proposal | null;
      if (left || !proposal) return;
      setState((now) => (now.step === "writing" ? { step: "ready", proposal } : now));
    }
    load().catch((error: unknown) => console.error(error));
    return () => {
      left = true;
    };
  }, [documentId, online]);

  async function ask(request: CreateProposalRequest) {
    setState({ step: "thinking", request });
    try {
      const answer = await post(`/api/documents/${documentId}/proposals`, request);
      setState({ step: "ready", proposal: answer as Proposal });
    } catch (error) {
      console.error(error);
      setState({
        step: "failed",
        request,
        problem: error instanceof Error ? error.message : "Something went wrong.",
      });
    }
  }

  async function accept(proposal: Proposal) {
    try {
      // Both 200 and 409 return a decision.
      const answer = await post(`/api/proposals/${proposal.id}/accept`, { approvedBy: myName }, 409);
      const decision = answer as MergeDecision;
      setState(
        decision.safe
          ? { step: "accepted" }
          : { step: "blocked", proposal, conflicts: decision.conflicts },
      );
    } catch (error) {
      console.error(error);
      setState({ step: "ready", proposal, problem: "I couldn’t accept that." });
    }
  }

  async function reject(proposal: Proposal) {
    try {
      await post(`/api/proposals/${proposal.id}/reject`);
      setState({ step: "writing" });
    } catch (error) {
      console.error(error);
      setState({ step: "ready", proposal, problem: "I couldn’t reject that." });
    }
  }

  const choose = useCallback(
    (targetId: string, sourceIds: string[]) =>
      setState((now) => ({
        step: "choosing",
        targetId,
        sourceIds,
        ...(now.step === "choosing" && now.replaces && { replaces: now.replaces }),
      })),
    [],
  );

  return {
    state,
    ask,
    accept,
    reject,
    tryAgain: (proposal: Proposal) => ask(requestAgain(proposal)),
    changeRequest: (proposal: Proposal) => {
      const { targetBlockId, sourceBlockIds } = requestAgain(proposal);
      setState({
        step: "choosing",
        targetId: targetBlockId,
        sourceIds: sourceBlockIds,
        replaces: proposal.id,
      });
    },
    choose,
    cancel: () => setState({ step: "writing" }),
  };
}

export type Suggestion = ReturnType<typeof useSuggestion>;
