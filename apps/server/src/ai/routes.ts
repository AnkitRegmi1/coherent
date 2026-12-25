import { AiConnection, SaveAiSettings } from "@coherent/protocol";
import { Router, type Response } from "express";
import { AiError, listModels } from "./chat.ts";
import { createChatProvider } from "./chatProvider.ts";
import type { AiSettingsStore } from "./settings.ts";

/** Answers with a code the page can explain. */
export function sendAiError(response: Response, error: unknown): void {
  if (!(error instanceof AiError)) throw error;
  console.error(error.message);
  response.status(502).json({ error: error.code });
}

export function aiRoutes(settings: AiSettingsStore): Router {
  const router = Router();

  router.get("/ai", (_request, response) => {
    response.json(settings.get());
  });

  router.post("/ai/models", async (request, response) => {
    const body = AiConnection.safeParse(request.body);
    if (!body.success) {
      response.status(400).json({ error: "INVALID_REQUEST" });
      return;
    }
    try {
      response.json(await listModels(settings.connectionFor(body.data)));
    } catch (error) {
      sendAiError(response, error);
    }
  });

  router.put("/ai", async (request, response) => {
    const body = SaveAiSettings.safeParse(request.body);
    if (!body.success) {
      response.status(400).json({ error: "INVALID_REQUEST" });
      return;
    }
    try {
      // Try it once, so a wrong key or model shows up here and not later.
      const provider = createChatProvider(settings.connectionFor(body.data), body.data.model);
      await provider.rewrite({
        instruction: "Fix the spelling.",
        target: { id: "test", kind: "paragraph", text: "Helo" },
        sources: [],
      });
      settings.save(body.data);
      response.json(settings.get());
    } catch (error) {
      sendAiError(response, error);
    }
  });

  router.delete("/ai", (_request, response) => {
    settings.clear();
    response.json(null);
  });

  return router;
}
