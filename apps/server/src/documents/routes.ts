import { DocumentTitle, type DocumentInfo } from "@coherent/protocol";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import type { Storage } from "../persistence/journal.ts";

/** Listing, creating and renaming files. */
export function documentRoutes(storage: Storage): Router {
  const router = Router();

  router.get("/documents", (_request, response) => {
    response.json(storage.listDocuments());
  });

  router.post("/documents", (request, response) => {
    const body = DocumentTitle.safeParse(request.body);
    if (!body.success) {
      response.status(400).json({ error: "INVALID_TITLE" });
      return;
    }
    const document: DocumentInfo = { id: randomUUID(), title: body.data.title };
    storage.createDocument(document);
    response.status(201).json(document);
  });

  router.patch("/documents/:id", (request, response) => {
    const body = DocumentTitle.safeParse(request.body);
    if (!body.success) {
      response.status(400).json({ error: "INVALID_TITLE" });
      return;
    }
    const { id } = request.params;
    if (!storage.renameDocument(id, body.data.title)) {
      response.status(404).json({ error: "UNKNOWN_DOCUMENT" });
      return;
    }
    response.json({ id, title: body.data.title } satisfies DocumentInfo);
  });

  return router;
}
