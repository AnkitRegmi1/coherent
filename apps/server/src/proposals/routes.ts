import { CreateProposalRequest, toBase64, type Proposal } from "@coherent/protocol";
import { Router } from "express";
import * as Y from "yjs";
import type { AiProvider } from "../ai/provider.ts";
import { broadcast, type Rooms } from "../rooms/rooms.ts";
import { checkProposal } from "./checkProposal.ts";
import { createProposal, UnknownBlockError } from "./createProposal.ts";
import { createMergeEdit } from "./mergeProposal.ts";

export function proposalRoutes(rooms: Rooms, ai: AiProvider): Router {
  const router = Router();
  // In memory only, so a restart clears it.
  const proposals = new Map<string, Proposal>();

  router.post("/documents/:id/proposals", async (request, response) => {
    const room = rooms.get(request.params.id);
    if (!room) {
      response.status(404).json({ error: "UNKNOWN_DOCUMENT" });
      return;
    }
    const body = CreateProposalRequest.safeParse(request.body);
    if (!body.success) {
      response.status(400).json({ error: "INVALID_REQUEST" });
      return;
    }
    try {
      const proposal = await createProposal(room.id, room.doc, ai, body.data);
      proposals.set(proposal.id, proposal);
      response.status(201).json(proposal);
    } catch (error) {
      if (error instanceof UnknownBlockError) {
        response.status(404).json({ error: "UNKNOWN_BLOCK" });
        return;
      }
      console.error("The AI could not make a suggestion:", error);
      response.status(502).json({ error: "AI_FAILED" });
    }
  });

  router.post("/proposals/:id/accept", (request, response) => {
    const proposal = proposals.get(request.params.id);
    const room = proposal && rooms.get(proposal.documentId);
    if (!proposal || !room) {
      response.status(404).json({ error: "UNKNOWN_PROPOSAL" });
      return;
    }
    // Must stay synchronous until the edit is saved, so that no other update
    // can land between validation and the write.
    const decision = checkProposal(proposal, room.id, room.doc);
    if (!decision.safe) {
        response.status(409).json(decision);
      return;
    }
    const edit = createMergeEdit(proposal, room.doc);
    room.journal.append(edit); // Persist before anyone sees it.
    proposals.set(proposal.id, { ...proposal, status: "merged" });
    Y.applyUpdate(room.doc, edit);
    broadcast(room, { type: "SERVER_UPDATE", update: toBase64(edit) });
    response.json(decision);
  });

  router.post("/proposals/:id/reject", (request, response) => {
    const proposal = proposals.get(request.params.id);
    if (!proposal) {
      response.status(404).json({ error: "UNKNOWN_PROPOSAL" });
      return;
    }
    if (proposal.status !== "open") {
      response.status(409).json({ error: "NOT_OPEN" });
      return;
    }
    proposals.set(proposal.id, { ...proposal, status: "rejected" });
    response.json({ status: "rejected" });
  });

  return router;
}
