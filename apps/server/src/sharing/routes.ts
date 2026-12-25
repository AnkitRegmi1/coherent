import { LinkAccess } from "@coherent/protocol";
import { Router } from "express";
import type { Storage } from "../persistence/journal.ts";
import type { ShareLinkStore } from "../persistence/shareLinks.ts";

/** The only file information a guest can ask for. */
export function guestRoutes(shareLinks: ShareLinkStore): Router {
  const router = Router();

  // The token travels in a header, so it doesn't end up in address logs.
  router.get("/shared", (request, response) => {
    const token = request.get("Authorization")?.replace(/^Bearer /, "") ?? "";
    const document = shareLinks.find(token);
    if (!document) {
      response.status(404).json({ error: "LINK_OFF" });
      return;
    }
    response.json(document);
  });

  return router;
}

/** Turning a file's links on and off. */
export function shareLinkRoutes(
  { hasDocument, shareLinks }: Storage,
  disconnect: (token: string) => void,
): Router {
  const router = Router();

  router.get("/documents/:id/links", (request, response) => {
    response.json(shareLinks.list(request.params.id));
  });

  router.put("/documents/:id/links/:access", (request, response) => {
    const access = LinkAccess.safeParse(request.params.access);
    if (!access.success || !hasDocument(request.params.id)) {
      response.status(404).json({ error: "UNKNOWN_DOCUMENT" });
      return;
    }
    response.json(shareLinks.turnOn(request.params.id, access.data));
  });

  router.delete("/documents/:id/links/:access", (request, response) => {
    const access = LinkAccess.safeParse(request.params.access);
    const link = access.success && shareLinks.turnOff(request.params.id, access.data);
    if (link) disconnect(link.token);
    response.json(null);
  });

  return router;
}
