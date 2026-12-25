import { AcceptRequest, CreateProposalRequest, readBlocks, toBase64 } from "@coherent/protocol";
import { Router } from "express";
import * as Y from "yjs";
import { checkFacts } from "../ai/checkFacts.ts";
import type { AiProvider } from "../ai/provider.ts";
import { sendAiError } from "../ai/routes.ts";
import type { Storage } from "../persistence/journal.ts";
import { broadcast, type Rooms } from "../rooms/rooms.ts";
import { checkProposal } from "./checkProposal.ts";
import { createProposal, UnknownBlockError } from "./createProposal.ts";
import { createMergeEdit } from "./mergeProposal.ts";

export function proposalRoutes(
  rooms: Rooms,
  storage: Storage,
  getAi: () => AiProvider,
): Router {
  const router = Router();
  const { proposals } = storage;

  router.get("/documents/:id/proposals/open", (request, response) => {
    response.json(proposals.latestOpen(request.params.id) ?? null);
  });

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
    const { replaces } = body.data;
    if (replaces !== undefined && proposals.get(replaces)?.documentId !== room.id) {
      response.status(404).json({ error: "UNKNOWN_PROPOSAL" });
      return;
    }
    try {
      const proposal = await createProposal(room.id, room.doc, getAi(), body.data);
      proposals.save(proposal);
      response.status(201).json(proposal);
    } catch (error) {
      if (error instanceof UnknownBlockError) {
        response.status(404).json({ error: "UNKNOWN_BLOCK" });
        return;
      }
      sendAiError(response, error);
    }
  });

  router.post("/documents/:id/check", async (request, response) => {
    const room = rooms.get(request.params.id);
    if (!room) {
      response.status(404).json({ error: "UNKNOWN_DOCUMENT" });
      return;
    }
    try {
      response.json(await checkFacts(readBlocks(room.doc), getAi()));
    } catch (error) {
      sendAiError(response, error);
    }
  });

  router.post("/proposals/:id/accept", (request, response) => {
    const body = AcceptRequest.safeParse(request.body);
    if (!body.success) {
      response.status(400).json({ error: "INVALID_REQUEST" });
      return;
    }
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
    // Persist both, or neither, before anyone sees the change.
    storage.transaction(() => {
      room.journal.append(edit, body.data.approvedBy, proposal.id);
      proposals.setStatus(proposal.id, "merged");
    });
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
    proposals.setStatus(proposal.id, "rejected");
    response.json({ status: "rejected" });
  });

  return router;
}
