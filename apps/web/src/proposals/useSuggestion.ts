import type {
  CreateProposalRequest,
  MergeConflict,
  MergeDecision,
  Proposal,
} from "@coherent/protocol";
import { useState } from "react";

/** Throws on failure, except for the `expected` status code. */
async function post(path: string, body?: unknown, expected?: number): Promise<unknown> {
  const response = await fetch(path, {
    method: "POST",
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok && response.status !== expected) {
    throw new Error(`The server answered ${response.status}`);
  }
  return response.json();
}

export type SuggestionState =
  | { step: "writing" }
  | { step: "choosing"; targetId: string; sourceIds: string[] }
  | { step: "thinking"; request: CreateProposalRequest }
  | { step: "failed"; request: CreateProposalRequest }
  | {
      step: "ready";
      request: CreateProposalRequest;
      proposal: Proposal;
      problem?: string;
    }
  | {
      step: "blocked";
      request: CreateProposalRequest;
      proposal: Proposal;
      conflicts: readonly MergeConflict[];
    }
  | { step: "accepted" };

export function useSuggestion(documentId: string) {
  const [state, setState] = useState<SuggestionState>({ step: "writing" });

  async function ask(request: CreateProposalRequest) {
    setState({ step: "thinking", request });
    try {
      const answer = await post(`/api/documents/${documentId}/proposals`, request);
      setState({ step: "ready", request, proposal: answer as Proposal });
    } catch (error) {
      console.error(error);
      setState({ step: "failed", request });
    }
  }

  async function accept(request: CreateProposalRequest, proposal: Proposal) {
    try {
      // Both 200 and 409 return a decision.
      const answer = await post(`/api/proposals/${proposal.id}/accept`, undefined, 409);
      const decision = answer as MergeDecision;
      setState(
        decision.safe
          ? { step: "accepted" }
          : { step: "blocked", request, proposal, conflicts: decision.conflicts },
      );
    } catch (error) {
      console.error(error);
      setState({ step: "ready", request, proposal, problem: "I couldn’t accept that." });
    }
  }

  async function reject(request: CreateProposalRequest, proposal: Proposal) {
    try {
      await post(`/api/proposals/${proposal.id}/reject`);
      setState({ step: "writing" });
    } catch (error) {
      console.error(error);
      setState({ step: "ready", request, proposal, problem: "I couldn’t reject that." });
    }
  }

  return {
    state,
    ask,
    accept,
    reject,
    choose: (targetId: string, sourceIds: string[]) =>
      setState({ step: "choosing", targetId, sourceIds }),
    cancel: () => setState({ step: "writing" }),
  };
}

export type Suggestion = ReturnType<typeof useSuggestion>;
