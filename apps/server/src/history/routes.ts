import { Router } from "express";
import type { Storage } from "../persistence/journal.ts";
import { buildHistory } from "./buildHistory.ts";

export function historyRoutes(storage: Storage): Router {
  const router = Router();
  router.get("/documents/:id/history", (request, response) => {
    const edits = storage.journalFor(request.params.id).readAll();
    response.json(buildHistory(edits, storage.proposals.get));
  });
  return router;
}
