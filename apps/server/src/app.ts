import express from "express";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { aiRoutes } from "./ai/routes.ts";
import { openAiSettings } from "./ai/settings.ts";
import { documentRoutes } from "./documents/routes.ts";
import { historyRoutes } from "./history/routes.ts";
import { openStorage } from "./persistence/journal.ts";
import { proposalRoutes } from "./proposals/routes.ts";
import { createRooms } from "./rooms/rooms.ts";
import { startSync } from "./rooms/sync.ts";
import { createOwner } from "./security.ts";
import { guestRoutes, shareLinkRoutes } from "./sharing/routes.ts";
import { onlyOwner, sessionRoutes } from "./sharing/session.ts";

const WEB_FILES = join(import.meta.dirname, "../../web/dist");

type Options = { dataDir: string; ownerPassword?: string | undefined };

/** Puts the whole server together. */
export function createApp({ dataDir, ownerPassword }: Options): Server {
  const owner = createOwner(ownerPassword);
  const storage = openStorage(join(dataDir, "coherent.sqlite"));
  const rooms = createRooms(storage);
  const aiSettings = openAiSettings(join(dataDir, "ai-settings.json"));

  const app = express();
  const server = createServer(app);
  const sync = startSync(server, { rooms, shareLinks: storage.shareLinks, owner });

  app.use((request, response, next) => {
    if (owner.mayAsk(request)) next();
    else response.status(403).json({ error: "NOT_ALLOWED" });
  });
  app.use(express.json());
  app.use("/api", sessionRoutes(owner));
  app.use("/api", guestRoutes(storage.shareLinks));
  // Everything below this line is for the owner only.
  app.use("/api", onlyOwner(owner));
  app.use("/api", documentRoutes(storage));
  app.use("/api", shareLinkRoutes(storage, sync.disconnect));
  app.use("/api", aiRoutes(aiSettings));
  app.use("/api", historyRoutes(storage));
  app.use("/api", proposalRoutes(rooms, storage, aiSettings.getProvider));
  // The built page, if there is one. During development Vite serves it instead.
  app.use(express.static(WEB_FILES));

  server.on("close", storage.close);
  return server;
}
