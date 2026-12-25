import { join } from "node:path";
import { createApp } from "./app.ts";

const PORT = Number(process.env["PORT"] ?? 3001);
const HOST = process.env["HOST"] ?? "127.0.0.1";
const DATA_DIR = process.env["DATA_DIR"] ?? join(import.meta.dirname, "../data");
// Set this to put the app online. Without it, the app works on this computer only.
const OWNER_PASSWORD = process.env["OWNER_PASSWORD"] || undefined;

createApp({ dataDir: DATA_DIR, ownerPassword: OWNER_PASSWORD }).listen(PORT, HOST, () => {
  console.log(`Server ready on port ${PORT}`);
});
